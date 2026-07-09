"""
plugins/loader.py — Kestrel Plugin Auto-Loader
===============================================
Discovers every ScanPlugin subclass in the plugins/ package using pkgutil
without a hardcoded registry. Provides run_all(), run_selected(), and
list_plugins() used by the scan runner and the Plugin Manager API.
"""

from __future__ import annotations

import importlib
import pkgutil
from typing import Optional

import plugins as _plugins_pkg
from plugins.base import Finding, PluginStatus, ScanPlugin


class PluginLoader:
    """
    Auto-discovers and manages all Kestrel scan plugins.

    Discovery algorithm:
    1. Walk the plugins package with pkgutil.walk_packages.
    2. Import each module.
    3. Inspect every attribute for ScanPlugin subclasses with a non-empty plugin_id.
    4. Instantiate each discovered class once and index by plugin_id.

    This means any new plugin file dropped into backend/plugins/ is
    automatically available without modifying any registry.
    """

    def __init__(self) -> None:
        self._plugins: dict[str, ScanPlugin] = {}
        self._discover()

    def _discover(self) -> None:
        """Walk the plugins package and register all ScanPlugin subclasses."""
        for _importer, modname, _ispkg in pkgutil.walk_packages(
            path=_plugins_pkg.__path__,
            prefix=_plugins_pkg.__name__ + ".",
            onerror=lambda name: None,  # Skip import errors gracefully
        ):
            try:
                module = importlib.import_module(modname)
            except Exception:
                continue  # Failed import — skip, don't crash the loader

            for attr_name in dir(module):
                attr = getattr(module, attr_name)
                if (
                    isinstance(attr, type)
                    and issubclass(attr, ScanPlugin)
                    and attr is not ScanPlugin
                    and getattr(attr, "plugin_id", "")
                ):
                    instance = attr()
                    self._plugins[attr.plugin_id] = instance

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def list_plugins(self, include_finding_counts: Optional[dict] = None) -> list[dict]:
        """
        Return a list of plugin descriptors for the Plugin Manager API.

        Args:
            include_finding_counts: Optional dict mapping plugin_id → int
                                    to annotate finding counts in the response.
        """
        counts = include_finding_counts or {}
        return [
            {
                "plugin_id": p.plugin_id,
                "status": p.status.value,
                "description": p.description(),
                "finding_count": counts.get(p.plugin_id, 0),
            }
            for p in self._plugins.values()
        ]

    def get_plugin(self, plugin_id: str) -> Optional[ScanPlugin]:
        """Return a plugin instance by ID, or None if not found."""
        return self._plugins.get(plugin_id)

    def run_all(
        self,
        target: dict,
        only_active: bool = True,
    ) -> dict[str, list[Finding]]:
        """
        Run all discovered plugins against the target.

        Args:
            target:      Target configuration dict (see ScanPlugin docstring).
            only_active: When True, skips PLANNED plugins and runs ACTIVE + BETA.
                         When False, runs all plugins including PLANNED stubs
                         (which return empty lists).

        Returns:
            Dict mapping plugin_id → list of Finding objects.
        """
        results: dict[str, list[Finding]] = {}
        for plugin_id, plugin in self._plugins.items():
            if only_active and plugin.status == PluginStatus.PLANNED:
                continue
            findings = plugin.execute(target)
            results[plugin_id] = findings
        return results

    def run_selected(
        self,
        target: dict,
        plugin_ids: list[str],
    ) -> dict[str, list[Finding]]:
        """
        Run only the specified plugins.

        Args:
            target:     Target configuration dict.
            plugin_ids: List of plugin_id strings to execute.

        Returns:
            Dict mapping plugin_id → list of Finding objects.
            Unknown plugin IDs are silently skipped.
        """
        results: dict[str, list[Finding]] = {}
        for pid in plugin_ids:
            plugin = self._plugins.get(pid)
            if plugin is not None:
                results[pid] = plugin.execute(target)
        return results

    def plugin_ids(self) -> list[str]:
        """Return a sorted list of all registered plugin IDs."""
        return sorted(self._plugins.keys())
