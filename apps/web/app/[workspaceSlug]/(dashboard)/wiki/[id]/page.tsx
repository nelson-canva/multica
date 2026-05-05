"use client";

import { use } from "react";
import { WikiDetailPage } from "@multica/views/wiki";

export default function WikiDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <WikiDetailPage pageId={id} />;
}
