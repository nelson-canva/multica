"use client";

import { useState } from "react";
import { ChevronRight, FileText, Plus, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useCurrentWorkspace, useWorkspacePaths } from "@multica/core/paths";
import { wikiListOptions, useCreateWikiPage, useDeleteWikiPage } from "@multica/core/wiki";
import { useWorkspaceId } from "@multica/core/hooks";
import { useNavigation } from "../../navigation";
import { WorkspaceAvatar } from "../../workspace/workspace-avatar";
import { PageHeader } from "../../layout/page-header";
import { Button } from "@multica/ui/components/ui/button";
import { Skeleton } from "@multica/ui/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@multica/ui/components/ui/dialog";
import { Input } from "@multica/ui/components/ui/input";
import { toast } from "sonner";

export function WikiListPage() {
  const workspace = useCurrentWorkspace();
  const wsId = useWorkspaceId();
  const p = useWorkspacePaths();
  const { push } = useNavigation();

  const { data: pages = [], isLoading } = useQuery(wikiListOptions(wsId));
  const createPage = useCreateWikiPage();
  const deletePage = useDeleteWikiPage();

  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function handleCreate() {
    const title = newTitle.trim();
    if (!title) return;
    createPage.mutate(
      { title, content: "" },
      {
        onSuccess: (page) => {
          setShowCreate(false);
          setNewTitle("");
          push(p.wikiDetail(page.id));
        },
        onError: () => toast.error("Failed to create wiki page"),
      },
    );
  }

  function handleDelete(id: string) {
    deletePage.mutate(id, {
      onSuccess: () => setConfirmDeleteId(null),
      onError: () => toast.error("Failed to delete wiki page"),
    });
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 min-h-0 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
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
          <span className="text-sm font-medium">Wiki</span>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Page
        </Button>
      </PageHeader>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {pages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-24 text-muted-foreground">
            <FileText className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm">No wiki pages yet</p>
            <p className="text-xs">Create a page to start documenting your workspace.</p>
            <Button size="sm" className="mt-2" onClick={() => setShowCreate(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Page
            </Button>
          </div>
        ) : (
          <ul className="divide-y">
            {pages.map((page) => (
              <li
                key={page.id}
                className="group flex items-center gap-3 px-4 py-3 hover:bg-accent/50 cursor-pointer"
                onClick={() => push(p.wikiDetail(page.id))}
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{page.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Updated {new Date(page.updated_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  className="hidden group-hover:flex items-center justify-center h-7 w-7 rounded-md hover:bg-destructive/10 hover:text-destructive text-muted-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDeleteId(page.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Wiki Page</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Input
              placeholder="Page title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
              }}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!newTitle.trim() || createPage.isPending}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog open={confirmDeleteId !== null} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete wiki page?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmDeleteId && handleDelete(confirmDeleteId)}
              disabled={deletePage.isPending}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
