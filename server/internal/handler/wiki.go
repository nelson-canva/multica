package handler

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/multica-ai/multica/server/internal/logger"
	db "github.com/multica-ai/multica/server/pkg/db/generated"
	"github.com/multica-ai/multica/server/pkg/protocol"
)

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type WikiPageResponse struct {
	ID             string  `json:"id"`
	WorkspaceID    string  `json:"workspace_id"`
	Title          string  `json:"title"`
	Content        string  `json:"content"`
	CreatorID      string  `json:"creator_id"`
	CreatorType    string  `json:"creator_type"`
	LastEditorID   *string `json:"last_editor_id,omitempty"`
	LastEditorType *string `json:"last_editor_type,omitempty"`
	CreatedAt      string  `json:"created_at"`
	UpdatedAt      string  `json:"updated_at"`
}

func wikiPageToResponse(p db.WikiPage) WikiPageResponse {
	return WikiPageResponse{
		ID:             uuidToString(p.ID),
		WorkspaceID:    uuidToString(p.WorkspaceID),
		Title:          p.Title,
		Content:        p.Content,
		CreatorID:      uuidToString(p.CreatorID),
		CreatorType:    p.CreatorType,
		LastEditorID:   uuidToPtr(p.LastEditorID),
		LastEditorType: textToPtr(p.LastEditorType),
		CreatedAt:      timestampToString(p.CreatedAt),
		UpdatedAt:      timestampToString(p.UpdatedAt),
	}
}

func wikiPagesToResponse(pages []db.WikiPage) []WikiPageResponse {
	out := make([]WikiPageResponse, len(pages))
	for i, p := range pages {
		out[i] = wikiPageToResponse(p)
	}
	return out
}

type CreateWikiPageRequest struct {
	Title   string `json:"title"`
	Content string `json:"content"`
}

type UpdateWikiPageRequest struct {
	Title   *string `json:"title"`
	Content *string `json:"content"`
}

const maxWikiTitleLen = 255

func validateWikiTitle(raw string) (string, error) {
	title := strings.TrimSpace(raw)
	if title == "" {
		return "", errors.New("title is required")
	}
	if len(title) > maxWikiTitleLen {
		return "", errors.New("title must be 255 characters or fewer")
	}
	return title, nil
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

func (h *Handler) ListWikiPages(w http.ResponseWriter, r *http.Request) {
	workspaceID := h.resolveWorkspaceID(r)
	wsUUID, ok := parseUUIDOrBadRequest(w, workspaceID, "workspace id")
	if !ok {
		return
	}
	pages, err := h.Queries.ListWikiPages(r.Context(), wsUUID)
	if err != nil {
		slog.Warn("ListWikiPages failed", append(logger.RequestAttrs(r), "error", err)...)
		writeError(w, http.StatusInternalServerError, "failed to list wiki pages")
		return
	}
	resp := wikiPagesToResponse(pages)
	writeJSON(w, http.StatusOK, map[string]any{"pages": resp, "total": len(resp)})
}

func (h *Handler) GetWikiPage(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	workspaceID := h.resolveWorkspaceID(r)
	idUUID, ok := parseUUIDOrBadRequest(w, id, "wiki page id")
	if !ok {
		return
	}
	wsUUID, ok := parseUUIDOrBadRequest(w, workspaceID, "workspace id")
	if !ok {
		return
	}
	page, err := h.Queries.GetWikiPage(r.Context(), db.GetWikiPageParams{
		ID: idUUID, WorkspaceID: wsUUID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "wiki page not found")
			return
		}
		slog.Warn("GetWikiPage failed", append(logger.RequestAttrs(r), "error", err)...)
		writeError(w, http.StatusInternalServerError, "failed to get wiki page")
		return
	}
	writeJSON(w, http.StatusOK, wikiPageToResponse(page))
}

func (h *Handler) CreateWikiPage(w http.ResponseWriter, r *http.Request) {
	var req CreateWikiPageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	title, err := validateWikiTitle(req.Title)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	workspaceID := h.resolveWorkspaceID(r)
	userID, ok := requireUserID(w, r)
	if !ok {
		return
	}
	wsUUID, ok := parseUUIDOrBadRequest(w, workspaceID, "workspace id")
	if !ok {
		return
	}
	userUUID, ok := parseUUIDOrBadRequest(w, userID, "user id")
	if !ok {
		return
	}
	actorType, actorID := h.resolveActor(r, userID, workspaceID)

	var creatorUUID pgtype.UUID
	var creatorType string
	if actorType == "agent" {
		agentUUID, ok2 := parseUUIDOrBadRequest(w, actorID, "agent id")
		if !ok2 {
			return
		}
		creatorUUID = agentUUID
		creatorType = "agent"
	} else {
		creatorUUID = userUUID
		creatorType = "member"
	}

	page, err := h.Queries.CreateWikiPage(r.Context(), db.CreateWikiPageParams{
		WorkspaceID: wsUUID,
		Title:       title,
		Content:     req.Content,
		CreatorID:   creatorUUID,
		CreatorType: creatorType,
	})
	if err != nil {
		slog.Warn("CreateWikiPage failed", append(logger.RequestAttrs(r), "error", err)...)
		writeError(w, http.StatusInternalServerError, "failed to create wiki page")
		return
	}
	resp := wikiPageToResponse(page)
	h.publish(protocol.EventWikiPageCreated, workspaceID, actorType, actorID, map[string]any{"page": resp})
	writeJSON(w, http.StatusCreated, resp)
}

func (h *Handler) UpdateWikiPage(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	workspaceID := h.resolveWorkspaceID(r)

	var req UpdateWikiPageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	userID, ok := requireUserID(w, r)
	if !ok {
		return
	}
	idUUID, ok := parseUUIDOrBadRequest(w, id, "wiki page id")
	if !ok {
		return
	}
	wsUUID, ok := parseUUIDOrBadRequest(w, workspaceID, "workspace id")
	if !ok {
		return
	}
	userUUID, ok := parseUUIDOrBadRequest(w, userID, "user id")
	if !ok {
		return
	}
	actorType, actorID := h.resolveActor(r, userID, workspaceID)

	var editorUUID pgtype.UUID
	var editorType pgtype.Text
	if actorType == "agent" {
		agentUUID, ok2 := parseUUIDOrBadRequest(w, actorID, "agent id")
		if !ok2 {
			return
		}
		editorUUID = agentUUID
		editorType = strToText("agent")
	} else {
		editorUUID = userUUID
		editorType = strToText("member")
	}

	params := db.UpdateWikiPageParams{
		ID:             idUUID,
		WorkspaceID:    wsUUID,
		LastEditorID:   editorUUID,
		LastEditorType: editorType,
	}
	if req.Title != nil {
		title, err := validateWikiTitle(*req.Title)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		params.Title = strToText(title)
	}
	if req.Content != nil {
		params.Content = strToText(*req.Content)
	}

	page, err := h.Queries.UpdateWikiPage(r.Context(), params)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "wiki page not found")
			return
		}
		slog.Warn("UpdateWikiPage failed", append(logger.RequestAttrs(r), "error", err)...)
		writeError(w, http.StatusInternalServerError, "failed to update wiki page")
		return
	}
	resp := wikiPageToResponse(page)
	h.publish(protocol.EventWikiPageUpdated, workspaceID, actorType, actorID, map[string]any{"page": resp})
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) DeleteWikiPage(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	workspaceID := h.resolveWorkspaceID(r)
	userID, ok := requireUserID(w, r)
	if !ok {
		return
	}
	idUUID, ok := parseUUIDOrBadRequest(w, id, "wiki page id")
	if !ok {
		return
	}
	wsUUID, ok := parseUUIDOrBadRequest(w, workspaceID, "workspace id")
	if !ok {
		return
	}
	actorType, actorID := h.resolveActor(r, userID, workspaceID)

	if _, err := h.Queries.DeleteWikiPage(r.Context(), db.DeleteWikiPageParams{
		ID: idUUID, WorkspaceID: wsUUID,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "wiki page not found")
			return
		}
		slog.Warn("DeleteWikiPage failed", append(logger.RequestAttrs(r), "error", err)...)
		writeError(w, http.StatusInternalServerError, "failed to delete wiki page")
		return
	}
	h.publish(protocol.EventWikiPageDeleted, workspaceID, actorType, actorID, map[string]any{"page_id": uuidToString(idUUID)})
	w.WriteHeader(http.StatusNoContent)
}
