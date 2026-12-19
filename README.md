# Estia

![Estia](docs/hero.jpg)

A daily heating schedule for Home Assistant that drives any `climate` entity,
with a Lovelace card to edit it. Named after Estia (Hestia), the Greek goddess
of the hearth.

- **Daily slots**: each slot has a start time and a setpoint. The active slot
  is the one with the latest start not after now; before the first start of
  the day (or on a day without slots), the last slot of the most recent
  earlier day that has any is still running. Add, move and delete slots from
  the card.
- **Day profiles**: slots live in named profiles (for example *Weekdays* and
  *Weekend*), and each weekday uses one profile. A new schedule starts with a
  single profile, *Every day* (named in Home Assistant's language), used all
  week. A Friday evening slot carries
  over into Saturday until Saturday's first slot starts.
- **Away**: when the presence sensor has been off for the away delay, the away
  setpoint wins over every slot.
- **Preheat**: when someone tracked by the Proximity integration is closer than
  the preheat radius **and** heading home, the slots apply even with the house
  empty. Being near but stationary (a day in town) does not count. Someone who
  has just arrived at the empty house counts too, for the away delay, while the
  presence sensor catches up; after that a presence sensor that is off means
  away, even with someone at home. Someone who arrived before the house was
  empty never counts: the house goes away, without preheating first.
- **Manual hold**: a setpoint changed by hand (the thermostat's own buttons, or
  the Home Assistant UI) is kept until the next slot starts, today or on the
  following days. The house going
  empty overrides and clears it. *Return to schedule* drops it.
- **Schedule switch**: off pauses the schedule (mode *Paused*): Estia leaves
  the thermostat alone, so the temperature is whatever you set by hand, and
  slots, away and preheat are ignored; back on
  switches the thermostat to heat if it was off, drops any hold and applies the
  schedule at once. *All off* stops the schedule and switches the thermostat
  off.
- **Boost**: the thermostat at its maximum for two hours, whatever the
  schedule says, even with the house empty; then back to what was before
  (thermostat off, the previous setpoint, or the schedule). Turning the dial
  by hand ends it.
- **Vacation**: a switch with its own setpoint (default 14 °C), for when the
  house stays empty for days; the away setpoint stays the one for an ordinary
  empty house. While vacation is on, its setpoint wins over the slots, away,
  preheat, manual holds and a paused schedule; a setpoint changed by hand is
  put back. Only Boost and the thermostat being off win over it, and when a
  boost ends the vacation setpoint comes back. It drops any manual hold, so
  switching it off brings back exactly what the schedule says. Switch it by
  hand or from an automation (see the
  [example](#example-automations)).
- **Thermostat off**: while the thermostat is off, the schedule does not touch
  it (mode *Off*); when it is switched back on, the schedule applies at once.
  Choosing *Scheduled* switches it back on.

Nothing here is specific to one brand of thermostat. The integration has no
dependencies besides Home Assistant (and pydantic, which Home Assistant
already pins).

## Installation

With [HACS](https://hacs.xyz/):

1. HACS → ⋮ → *Custom repositories* → add `https://github.com/vjt/ha-estia`,
   category *Integration*.
2. Install **Estia**, restart Home Assistant.
3. *Settings → Devices & services → Add integration → Estia*.

Manually: copy `custom_components/estia` into your configuration's
`custom_components/` and restart.

Requires Home Assistant 2026.2 or later.

## Configuration

The setup form asks for:

| Field | |
|---|---|
| Name | Name of the schedule's device. |
| Thermostat | The `climate` entity to drive. One schedule per thermostat. |
| Presence sensor | A `binary_sensor` that is on while someone is home (e.g. a group of `person` entities, or your alarm's occupancy sensor). |
| Proximity distance sensors | Optional, one per person: the *distance* sensors created by the [Proximity](https://www.home-assistant.io/integrations/proximity/) integration. Their *direction of travel* sensors are found automatically. Leave empty to disable preheat. |
| Number of daily slots | Slots to start with in the *Every day* profile, spread evenly over the day at 20 °C. Change them, and add profiles, from the card afterwards. |

The presence and proximity sensors can be changed later with *Reconfigure*.

### Entities

| Entity | |
|---|---|
| `sensor.<name>_mode` | `home`, `away`, `preheat`, `manual`, `boost`, `vacation`, `paused` (manual with no expiry) or `off`. Its attributes carry the profiles (each with its slots, sorted by start), the week, today's profile, the active slot, the hold expiry and the target: this is what the card reads. |
| `switch.<name>_schedule` | Schedule on/off. |
| `switch.<name>_boost` | Boost on/off (ends by itself after two hours). |
| `switch.<name>_vacation` | Vacation on/off. |
| `switch.<name>_preheat_on_the_way_home` | Preheat on/off. |
| `number.<name>_away_setpoint` | Setpoint while the house is empty (default 16 °C). |
| `number.<name>_away_delay` | Minutes the house must be empty before the away setpoint applies (default 10). |
| `number.<name>_preheat_radius` | Preheat radius in km (default 20). |
| `number.<name>_vacation_setpoint` | Setpoint while vacation is on (default 14 °C). |
| `button.<name>_return_to_schedule` | Drop the manual hold. |
| `button.<name>_all_off` | Stop the schedule and switch the thermostat off. |

Entity ids follow the name you gave the schedule and your language.

### Services

All take `config_entry_id` (the schedule; the mode sensor's
`config_entry_id` attribute).

| Service | Fields | |
|---|---|---|
| `estia.set_slot` | `profile_id`, `slot_id`, `start`, `setpoint` | Change a slot. |
| `estia.add_slot` | `profile_id`, `start`, `setpoint` | Add a slot. |
| `estia.remove_slot` | `profile_id`, `slot_id` | Remove a slot. |
| `estia.add_profile` | `name`, `copy_from` | Add a profile with a copy of the slots of the profile `copy_from`. |
| `estia.rename_profile` | `profile_id`, `name` | Rename a profile. |
| `estia.remove_profile` | `profile_id` | Remove a profile. Refused while a weekday uses it. |
| `estia.assign_day` | `day` (`monday` … `sunday`), `profile_id` | Make a weekday use a profile. |
| `estia.resume` | | Drop the manual hold and apply the schedule now. |

Two slots of the same profile cannot start at the same time. Profile ids come
from the mode sensor's `profiles` attribute.

### Events

| Event | Data |
|---|---|
| `estia_mode_changed` | `config_entry_id`, `mode`, `previous_mode`, `target` (the setpoint pushed, or null), `away_setpoint` |
| `estia_off` | `config_entry_id` (after *All off*) |
| `estia_resumed` | `config_entry_id`, `target` (after the schedule switch is turned back on) |

## The panel and the card

Each schedule gets its own **sidebar item**, titled after its device (rename
the device or the entry to rename it): Home Assistant's thermostat card to
set the temperature by hand, the schedule card, and the temperature history
over 24 hours, 7 or 30 days, with the stretches when the heating was
probably on shaded: heat mode with the target above the room, or the room
still rising by 0.3 °C/h or more over the last hour right after that (the
radiators stay hot once the target is reached). An estimate, for thermostats
that do not report when they call for heat. Nothing to configure.

<img src="docs/panel-phone.png" alt="The panel on a phone: thermostat, actions, schedule and who is on the way home" width="320">

The card is bundled with the integration and loaded automatically; there is
no separate resource to add. To put it on a dashboard as well:

```yaml
type: custom:estia-card
entity: sensor.heating_mode
# title: Living room   # optional, defaults to the thermostat's name
```

- **Scheduled / Boost / All off**: one choice at a time; choosing one undoes
  the others. Scheduled off keeps the current temperature with no end. With
  the thermostat switched off by hand and the schedule on, none is marked:
  choosing Scheduled switches the thermostat back on.
- The header shows the mode and, while a manual hold or a boost runs, until
  when.
- **Schedule**: a row of profile chips (today's profile marked with a dot) to
  pick the profile shown, a row of the seven weekdays with the profile each
  uses, the 24 h bar of the chosen profile, one segment per slot coloured by
  setpoint, with a marker for now and the active slot outlined when the
  profile is today's, and a summary of the away and preheat settings. **Edit**
  unlocks it:
  - tap a **weekday** to give it the profile on display;
  - **add profile** (a copy of the one on display), **rename** and **delete**
    a profile; delete is disabled while a weekday uses it;
  - **drag** the white line at a slot's start to move it (15-minute steps);
  - **tap** a segment to set its start and setpoint (type it, drag the
    slider, scroll, or − / +);
  - **long-press** a segment, then tap *Delete*, to remove it;
  - **+** adds a slot at noon (or in the middle of the longest gap);
  - the away setpoint, delay, preheat and radius as Home Assistant's own
    controls (the radius hidden while preheat is off).

English and Italian; other languages fall back to English.

## More than one thermostat

Add Estia once per thermostat. Each entry is a complete, independent
schedule: its own slots, away setpoint and delay, preheat, boost and manual
hold, its own device and entities, and its own sidebar item. The same
thermostat cannot be added twice.

What this means today:

- **Nothing is shared.** The presence and proximity sensors are chosen again
  for each entry, and changing the away delay in one does not change the
  others.
- **No house-wide controls.** *All off*, *Boost* and *Vacation* act on one
  thermostat.
- **One sidebar item per thermostat**, titled after its device.
- **Events carry `config_entry_id`.** The example automations below fire
  for every thermostat; filter on `config_entry_id` (the mode sensor's
  attribute) if you want them for one only.

Estia has been built and tested with a single thermostat. A shared panel
with a room picker, house-wide *All off* / *Boost* and per-house
notifications would be the way to grow it; patches welcome.

## Example automations

The integration fires events instead of sending notifications, so what to
say, and to whom, is up to your automations. These are the ones running at
the author's home, translated; replace `notify.notify` with your own notify
service (a phone, or a group of them).

<img src="docs/notifications.png" alt="Preheat started and Heating lowered notifications on a phone" width="480">

**House empty, and someone on the way back.** One automation for both mode
changes, so the two messages stay side by side:

```yaml
- alias: Heating - away and preheat
  mode: queued
  triggers:
    - trigger: event
      event_type: estia_mode_changed
      event_data:
        mode: away
    - trigger: event
      event_type: estia_mode_changed
      event_data:
        mode: preheat
  actions:
    - action: notify.notify
      data:
        title: >-
          {{ 'Heating lowered' if trigger.event.data.mode == 'away'
             else 'Preheat started' }}
        message: >-
          {% if trigger.event.data.mode == 'away' %}Nobody home:
          {{ trigger.event.data.away_setpoint }} °C until someone is back.
          {% else %}Someone is on the way back: heating to the schedule,
          {{ trigger.event.data.target }} °C.{% endif %}
```

**All off**, so that whoever did not press it knows:

```yaml
- alias: Heating - off
  mode: queued
  triggers:
    - trigger: event
      event_type: estia_off
  actions:
    - action: notify.notify
      data:
        title: Heating off
        message: Schedule stopped and thermostat off. Choose Scheduled to resume.
```

**Back on schedule**, after Scheduled is chosen again:

```yaml
- alias: Heating - resumed
  mode: queued
  triggers:
    - trigger: event
      event_type: estia_resumed
  actions:
    - action: notify.notify
      data:
        title: Heating resumed
        message: Schedule active again, {{ trigger.event.data.target }} °C.
```

**Vacation from a calendar**, an example rather than one of the author's:
vacation on when an event with "vacation" in its title starts, off when it
ends.

```yaml
- alias: Heating - vacation from the calendar
  mode: queued
  triggers:
    - trigger: calendar
      event: start
      entity_id: calendar.family
      id: "on"
    - trigger: calendar
      event: end
      entity_id: calendar.family
      id: "off"
  conditions:
    - condition: template
      value_template: "{{ 'vacation' in trigger.calendar_event.summary | lower }}"
  actions:
    - action: "switch.turn_{{ trigger.id }}"
      target:
        entity_id: switch.heating_vacation
```

With [more than one thermostat](#more-than-one-thermostat), add the entry to
each trigger's `event_data` to notify for one of them only:

```yaml
    - trigger: event
      event_type: estia_off
      event_data:
        config_entry_id: 0123456789abcdef0123456789abcdef  # the mode sensor's config_entry_id attribute
```

## Development

```bash
uv venv .venv && uv pip install -e ".[dev]"   # Python 3.13
(cd card && npm install)
./scripts/check.sh                            # pyright, pytest, ruff, card build
```

The card's sources are in `card/src` (Lit + TypeScript); `npm run build` in
`card/` writes `custom_components/estia/frontend/estia-card.js`, which is
committed because HACS installs the repository as it is. `check.sh` fails if
the committed file is stale.

The scheduling logic is a pure function in
`custom_components/estia/scheduler.py`, table-tested in
`tests/test_scheduler.py`.

## License

MIT
