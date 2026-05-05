import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { wikiKeys } from "./queries";
import { useWorkspaceId } from "../hooks";
import type { WikiPage, CreateWikiPageRequest, UpdateWikiPageRequest } from "../types/wiki";

export function useCreateWikiPage() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: (data: CreateWikiPageRequest) => api.createWikiPage(data),
    onSuccess: (page) => {
      qc.setQueryData<WikiPage[]>(wikiKeys.list(wsId), (old) =>
        old ? [page, ...old] : [page],
      );
      qc.setQueryData<WikiPage>(wikiKeys.detail(wsId, page.id), page);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: wikiKeys.list(wsId) });
    },
  });
}

export function useUpdateWikiPage() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & UpdateWikiPageRequest) =>
      api.updateWikiPage(id, data),
    onMutate: async ({ id, ...data }) => {
      await qc.cancelQueries({ queryKey: wikiKeys.detail(wsId, id) });
      const prev = qc.getQueryData<WikiPage>(wikiKeys.detail(wsId, id));
      if (prev) {
        qc.setQueryData<WikiPage>(wikiKeys.detail(wsId, id), { ...prev, ...data });
      }
      return { prev, id };
    },
    onError: (_err, { id }, ctx) => {
      if (ctx?.prev) qc.setQueryData(wikiKeys.detail(wsId, id), ctx.prev);
    },
    onSuccess: (page) => {
      qc.setQueryData<WikiPage>(wikiKeys.detail(wsId, page.id), page);
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: wikiKeys.detail(wsId, id) });
      qc.invalidateQueries({ queryKey: wikiKeys.list(wsId) });
    },
  });
}

export function useDeleteWikiPage() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: (id: string) => api.deleteWikiPage(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: wikiKeys.list(wsId) });
      const prev = qc.getQueryData<WikiPage[]>(wikiKeys.list(wsId));
      qc.setQueryData<WikiPage[]>(wikiKeys.list(wsId), (old) =>
        old ? old.filter((p) => p.id !== id) : old,
      );
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(wikiKeys.list(wsId), ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: wikiKeys.all(wsId) });
    },
  });
}
