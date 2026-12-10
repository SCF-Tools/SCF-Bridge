const requests = [
    '50x Red Wool',
    '20x Yellow Stained Glass',
    '1x Compass',
    '20x Mithril',
    '1x Firework Rocket',
    '1x Coffee',
    '1x Door',
    "3x Rabbit's Feet",
    '1x Superboom TNT',
    '1x Pumpkin',
    '1x Flint and Steel',
    '50x Nether Quartz Ore'
];

export function getFetchur() {
    const today = new Date();
    today.setHours(today.getHours() - 6);
    return requests[today.getDate() % requests.length];
}
