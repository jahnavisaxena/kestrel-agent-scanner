"""app/schemas/plugin.py — Plugin info response schema."""

from __future__ import annotations

from pydantic import BaseModel


class PluginInfo(BaseModel):
    plugin_id: str
    status: str
    description: str
    finding_count: int = 0
