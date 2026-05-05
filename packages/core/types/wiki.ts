export interface WikiPage {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  creator_id: string;
  creator_type: string;
  last_editor_id?: string;
  last_editor_type?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateWikiPageRequest {
  title: string;
  content?: string;
}

export interface UpdateWikiPageRequest {
  title?: string;
  content?: string;
}

export interface ListWikiPagesResponse {
  pages: WikiPage[];
  total: number;
}
