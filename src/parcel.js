// What players send each other, cut into messages. SLOW parts (gear and name, record table) go once a second.
export const SLOW = ['i', 'r'];
// one message must stay under 16 kB: names and record tables of several players travel one by one
export const parcels = (ps, ids) => (ps.length > 1 && ps.some((q) => SLOW.some((k) => k in q.m)) ? ps.map((q) => ({ ps: [q], ids })) : [{ ps, ids }]);
