export type TimedBlock = { id: string; startMin: number; endMin: number };
export type PlacedBlock = TimedBlock & { column: number; columns: number };

/**
 * Menyusun acara yang tumpang tindih dalam satu hari ke beberapa kolom
 * (seperti Google Calendar). Setiap kelompok tumpang tindih berbagi jumlah kolom.
 */
export function layoutDay(blocks: TimedBlock[], minDuration = 20): PlacedBlock[] {
  const sorted = [...blocks]
    .map((b) => ({ ...b, endMin: Math.max(b.endMin, b.startMin + minDuration) }))
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const result: PlacedBlock[] = [];
  let group: (TimedBlock & { column: number })[] = [];
  let groupEnd = -1;
  let columnEnds: number[] = [];

  const flush = () => {
    const columns = Math.max(1, columnEnds.length);
    for (const g of group) result.push({ ...g, columns });
    group = [];
    columnEnds = [];
  };

  for (const b of sorted) {
    if (b.startMin >= groupEnd && group.length) {
      flush();
      groupEnd = -1;
    }
    let col = columnEnds.findIndex((end) => end <= b.startMin);
    if (col === -1) {
      col = columnEnds.length;
      columnEnds.push(b.endMin);
    } else {
      columnEnds[col] = b.endMin;
    }
    group.push({ ...b, column: col });
    groupEnd = Math.max(groupEnd, b.endMin);
  }
  if (group.length) flush();
  return result;
}
