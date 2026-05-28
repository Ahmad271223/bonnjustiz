// Mock Data for BfJ Prototype

export const liegenschaften = ['Hauptgebäude', 'Nebengebäude A', 'Nebengebäude B'];
export const floors = ['EG', '1. OG', '2. OG', '3. OG', '4. OG'];

// 1400 Nutzer (wir simulieren hier nur eine Handvoll für die UI, aber die Statistik zeigt 1400)
export const users = [
  { id: 'u1', name: 'Max Mustermann', role: 'Mitarbeiter', labels: ['Ersthelfer'] },
  { id: 'u2', name: 'Anna Schmidt', role: 'Führungskraft', labels: ['Brandschutzhelfer'] },
  { id: 'u3', name: 'Lukas Weber', role: 'Mitarbeiter', labels: [] },
  { id: 'u4', name: 'Julia Wagner', role: 'Mitarbeiter', labels: ['Evakuierungshelfer'] },
  { id: 'u5', name: 'Thomas Müller', role: 'Systemadministrator', labels: [] },
];

// 920 Arbeitsplätze verteilt auf 3 Liegenschaften
export const desks = Array.from({ length: 920 }, (_, i) => {
  const lIdx = i % 3;
  const fIdx = (i % 15) % 5;
  return {
    id: `d${i + 1}`,
    name: `AP-${lIdx + 1}.${fIdx}.${i}`,
    type: i % 10 === 0 ? 'Führungskraft' : 'Standard',
    equipment: i % 3 === 0 ? ['2 Monitore', 'Stehschreibtisch'] : ['1 Monitor', 'Dockingstation'],
    status: i % 5 === 0 ? 'booked' : 'available',
    liegenschaft: liegenschaften[lIdx],
    floor: floors[fIdx],
  };
});

// 15 Besprechungsräume laut Leistungsbeschreibung
export const rooms = Array.from({ length: 15 }, (_, i) => {
  const lIdx = i % 3;
  return {
    id: `r${i + 1}`,
    name: `Konferenzraum ${i + 1} (${liegenschaften[lIdx]})`,
    capacity: (i % 4 + 1) * 4, // 4, 8, 12, 16
    equipment: ['Beamer', 'Whiteboard', 'Videokonferenz'],
    liegenschaft: liegenschaften[lIdx],
    floor: floors[i % 5],
  };
});

// 400 Parkplätze
export const parkings = Array.from({ length: 400 }, (_, i) => {
  const lIdx = i % 3;
  return {
    id: `p${i + 1}`,
    name: `P-${lIdx + 1}-${i + 1}`,
    type: i % 20 === 0 ? 'Barrierefrei' : (i % 10 === 0 ? 'Elektro' : 'Standard'),
    isElectric: i % 10 === 0,
    isDisabled: i % 20 === 0,
    liegenschaft: liegenschaften[lIdx],
    status: i % 7 === 0 ? 'booked' : 'available',
  };
});

export const initialBookings = [
  { id: 'b1', resourceId: 'd1', resourceType: 'desk', userId: 'u1', date: new Date().toISOString().split('T')[0], isAnonymous: false },
  { id: 'b2', resourceId: 'p1', resourceType: 'parking', userId: 'u2', date: new Date().toISOString().split('T')[0], isAnonymous: true },
];

export const systemStats = {
  totalEmployees: 1400,
  totalLicenses: 1400,
  totalDesks: 920,
  totalRooms: 15,
  totalParkings: 400,
  properties: 3
};
