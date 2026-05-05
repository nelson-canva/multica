-- name: ListWikiPages :many
SELECT * FROM wiki_pages
WHERE workspace_id = $1
ORDER BY updated_at DESC;

-- name: GetWikiPage :one
SELECT * FROM wiki_pages
WHERE id = $1 AND workspace_id = $2;

-- name: CreateWikiPage :one
INSERT INTO wiki_pages (workspace_id, title, content, creator_id, creator_type)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

-- name: UpdateWikiPage :one
UPDATE wiki_pages SET
    title = COALESCE(sqlc.narg('title'), title),
    content = COALESCE(sqlc.narg('content'), content),
    last_editor_id = $3,
    last_editor_type = $4,
    updated_at = now()
WHERE id = $1 AND workspace_id = $2
RETURNING *;

-- name: DeleteWikiPage :one
DELETE FROM wiki_pages
WHERE id = $1 AND workspace_id = $2
RETURNING id;
