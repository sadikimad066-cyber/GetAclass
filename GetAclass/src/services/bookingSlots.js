const minutesPerDay = 24 * 60;

function timeLabel(minutes) {
  const hour = Math.floor(minutes / 60) % 24;
  return `${String(hour).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function makeSlot(period, start, duration) {
  const end = start + duration;
  const label = `${timeLabel(start)} – ${timeLabel(end)}`;
  return {
    id: `${timeLabel(start)}-${timeLabel(end)}`, period, start, duration,
    label: end >= minutesPerDay ? `${label} (le lendemain)` : label,
  };
}

function buildSlots(period, start, end, duration, step) {
  const slots = [];
  for (let from = start; from + duration <= end; from += step) {
    slots.push(makeSlot(period, from, duration));
  }
  return slots;
}

function daytimeGroup(name, start, end) {
  return {
    label: `${name} (${timeLabel(start)}–${timeLabel(end)})`,
    slots: [makeSlot('day', start, end - start), ...buildSlots('day', start, end, 60, 15)],
  };
}

const groups = [
  daytimeGroup('Matin', 9 * 60, 12 * 60 + 15),
  daytimeGroup('Après-midi', 14 * 60, 17 * 60 + 15),
  { label: 'Soirée (créneaux de 2 h)', slots: buildSlots('evening', 17 * 60 + 30, 26 * 60, 120, 120) },
];
const slotsById = new Map(groups.flatMap(group => group.slots.map(slot => [slot.id, slot])));

function find(id) { return slotsById.get(id); }

function groupsFor(policy) {
  return groups.map(group => ({ ...group, slots: group.slots.filter(slot => policy.allowsSlot(slot)) }))
    .filter(group => group.slots.length > 0);
}

module.exports = { find, groupsFor };
