"""Every mode the sensor can report has a name in each language and an icon."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from custom_components.estia.const import EntityKey, Mode

COMPONENT = Path(__file__).parent.parent / "custom_components" / "estia"
STRINGS = [COMPONENT / "strings.json", *sorted((COMPONENT / "translations").glob("*.json"))]


@pytest.mark.parametrize("path", STRINGS, ids=lambda path: path.name)
def test_every_mode_is_translated(path: Path) -> None:
    states = json.loads(path.read_text())["entity"]["sensor"][EntityKey.MODE]["state"]
    assert set(states) == {mode.value for mode in Mode}


def test_every_mode_has_an_icon() -> None:
    icons = json.loads((COMPONENT / "icons.json").read_text())
    assert set(icons["entity"]["sensor"][EntityKey.MODE]["state"]) == {mode.value for mode in Mode}
