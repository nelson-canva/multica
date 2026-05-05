import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { WikiDetailPage } from "@multica/views/wiki";
import { useWorkspaceId } from "@multica/core/hooks";
import { wikiDetailOptions } from "@multica/core/wiki";
import { useDocumentTitle } from "@/hooks/use-document-title";

export function WikiDetailDesktopPage() {
  const { id } = useParams<{ id: string }>();
  const wsId = useWorkspaceId();
  const { data: page } = useQuery(wikiDetailOptions(wsId, id!));

  useDocumentTitle(page?.title ?? "Wiki");

  if (!id) return null;
  return <WikiDetailPage pageId={id} />;
}
