// Keep CARD_SET's four story reward indices and legacy save conversion intact.
const NEW_CARDS = {
  blackened_oath: { name: 'Blackened Oath', type: 'Sword', rarity: 'Unreal', tag: 'Finisher', cd: 20, sp: 48, kanji: '誓', icon: 'grid', c: ['#ffded7','#b8252e'], clip: 'slam', dur: .86, free: .62,
    desc: 'Cleave an 18 m line through the field. Guards and shields take half again as much damage.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: .35, op: 'releaseCard' }] },
  ink_blossom: { name: 'Ink Blossom', type: 'Sword', rarity: 'Mythic', tag: 'Breaker', cd: 14, sp: 38, kanji: '花', icon: 'wheel', c: ['#ffd4d7','#c93a43'], clip: 's3', dur: .45, free: .18, mobile: 1,
    desc: 'Shards follow you for three seconds. Every third wave can break a chain open, even while you dash.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: .14, op: 'releaseCard' }] },
  rift_draw: { name: 'Rift Draw', type: 'Sword', rarity: 'Legendary', tag: 'Opener', cd: 8, sp: 23, kanji: '裂', icon: 'crescent', c: ['#f6f0ff','#8f2eff'], clip: 'flick', dur: .61, free: .42,
    desc: 'Draw a 15 m tear through enemy guards and pull foes toward the split.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: .28, op: 'releaseCard' }] },
  absolute_repulse: { name: 'Absolute Repulse', type: 'Staff', rarity: 'Epic', tag: 'Breaker', cd: 12, sp: 32, kanji: '斥', icon: 'palm', c: ['#ede6d6','#8395ae'], clip: 'floatCast', dur: .77, free: .52,
    desc: 'Rise above a 10 m pressure wave. Scatter enemies, stagger elites and erase incoming projectiles.',
    timeline: [{ t: 0, op: 'float', y: .6, dur: .35 }, { t: 0, op: 'primeCard' }, { t: .35, op: 'releaseCard' }] },
  pyre_of_ash: { name: 'Pyre of Ash', type: 'Staff', rarity: 'Legendary', tag: 'Opener', cd: 9, sp: 26, kanji: '灰', icon: 'wheel', c: ['#ffa82e','#c93a43'], clip: 'cast', dur: .58, free: .39,
    desc: 'Ignite the ground beneath your target for 3.5 seconds. Black flames cling to foes who leave the fire.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: .25, op: 'releaseCard' }] },
  parting_blow: { name: 'Parting Blow', type: 'Gauntlets', rarity: 'Unreal', tag: 'Finisher', cd: 22, sp: 50, kanji: '離', icon: 'palm', c: ['#ede6d6','#8094ad'], clip: 'p3', dur: .89, free: .67,
    desc: 'Step into a single punch that splits the air for 20 m. Close a full chain for devastating damage.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: .1, op: 'lunge', d: 1, dur: .25 }, { t: .4, op: 'releaseCard' }] },
  spiral_drive: { name: 'Spiral Drive', type: 'Gauntlets', rarity: 'Mythic', tag: 'Opener', cd: 9, sp: 26, kanji: '旋', icon: 'palm', c: ['#ecfff9','#32cbe8'], clip: 'voltDash', dur: .74, free: .57,
    desc: 'Rush a target and pin it in a spinning palm strike. The last pulse throws it back.',
    timeline: [{ t: 0, op: 'primeCard' }, { t: 0, op: 'lunge', d: 12, dur: .22, toTarget: 1.05 }, { t: .22, op: 'releaseCard' }] }
};
Object.assign(SKILL_DATA, NEW_CARDS);
