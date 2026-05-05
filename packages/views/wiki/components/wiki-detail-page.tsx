"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Check, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useCurrentWorkspace, useWorkspacePaths } from "@multica/core/paths";
import { wikiDetailOptions, useUpdateWikiPage } from "@multica/core/wiki";
import { useWorkspaceId } from "@multica/core/hooks";
import { api } from "@multica/core/api";
import { useFileUpload } from "@multica/core/hooks/use-file-upload";
import { AppLink } from "../../navigation";
import { WorkspaceAvatar } from "../../workspace/workspace-avatar";
import { PageHeader } from "../../layout/page-header";
import { ContentEditor, type ContentEditorRef, TitleEditor, type TitleEditorRef, useFileDropZone, FileDropOverlay } from "../../editor";
import { Skeleton } from "@multica/ui/components/ui/skeleton";
import { toast } from "sonner";

interface WikiDetailPageProps {
  pageId: string;
}

export function WikiDetailPage({ pageId }: WikiDetailPageProps) {
  const workspace = useCurrentWorkspace();
  const wsId = useWorkspaceId();
  const p = useWorkspacePaths();
  const { data: page, isLoading } = useQuery(wikiDetailOptions(wsId, pageId));
  const updatePage = useUpdateWikiPage();

  const [title, setTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const titleRef = useRef<TitleEditorRef>(null);
  const contentRef = useRef<ContentEditorRef>(null);

  // Seed local title when page loads
  useEffect(() => {
    if (page) {
      setTitle(page.title);
    }
  }, [page?.id]);

  const { uploadWithToast } = useFileUpload(api);

  const handleUploadFile = useCallback(
    async (file: File) => {
      return uploadWithToast(file);
    },
    [uploadWithToast],
  );

  const { isDragOver, dropZoneProps } = useFileDropZone({
    onDrop: (files) => {
      files.forEach((f) => contentRef.current?.uploadFile(f));
    },
  });

  function scheduleSave(newTitle: string, newContent?: string) {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    setLastSaved(false);
    saveTimeoutRef.current = setTimeout(() => {
      const content = newContent ?? contentRef.current?.getMarkdown() ?? "";
      setIsSaving(true);
      updatePage.mutate(
        { id: pageId, title: newTitle, content },
        {
          onSuccess: () => {
            setIsSaving(false);
            setLastSaved(true);
            setTimeout(() => setLastSaved(false), 2000);
          },
          onError: () => {
            setIsSaving(false);
            toast.error("Failed to save wiki page");
          },
        },
      );
    }, 1000);
  }

  function handleTitleChange(newTitle: string) {
    setTitle(newTitle);
    scheduleSave(newTitle);
  }

  function handleContentChange(content: string) {
    scheduleSave(title, content);
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 min-h-0 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-8 max-w-3xl mx-auto w-full space-y-4">
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex flex-1 min-h-0 items-center justify-center text-muted-foreground">
        <p className="text-sm">Wiki page not found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <PageHeader className="gap-1.5 justify-between">
        <div className="flex items-center gap-1.5">
          <WorkspaceAvatar name={workspace?.name ?? "W"} size="sm" />
          <span className="text-sm text-muted-foreground">{workspace?.name ?? "Workspace"}</span>
          <ChevronRight className="h-3 w-3 text-muted-foreground" />
          <AppLink href={p.wiki()} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Wiki
          </AppLink>
          <ChevronRight className="h-3 w-3 text-muted-foreground" />
          <span className="text-sm font-medium truncate max-w-48">{page.title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {isSaving && (
            <span className="flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              Saving…
            </span>
          )}
          {lastSaved && !isSaving && (
            <span className="flex items-center gap-1 text-green-600">
              <Check className="h-3 w-3" />
              Saved
            </span>
          )}
        </div>
      </PageHeader>

      <div
        className="relative flex flex-1 min-h-0 flex-col overflow-y-auto"
        {...dropZoneProps}
      >
        {isDragOver && <FileDropOverlay />}
        <div className="mx-auto w-full max-w-3xl px-8 py-8 flex flex-col gap-2">
          <TitleEditor
            ref={titleRef}
            defaultValue={page.title}
            onChange={handleTitleChange}
            placeholder="Untitled"
          />
          <ContentEditor
            ref={contentRef}
            defaultValue={page.content}
            onUpdate={handleContentChange}
            placeholder="Start writing…"
            onUploadFile={handleUploadFile}
          />
        </div>
      </div>
    </div>
  );
}
