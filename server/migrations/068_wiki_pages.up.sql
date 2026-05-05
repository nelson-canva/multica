CREATE TABLE wiki_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    creator_id UUID NOT NULL,
    creator_type TEXT NOT NULL DEFAULT 'member',
    last_editor_id UUID,
    last_editor_type TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX wiki_pages_workspace_id_idx ON wiki_pages(workspace_id);
CREATE INDEX wiki_pages_workspace_updated_idx ON wiki_pages(workspace_id, updated_at DESC);
