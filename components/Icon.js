// 24x24 çizgi simgeler. Yanında yazı yoksa düğmeye aria-label verilir.
const PATHS = {
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM16 16l4.5 4.5',
  heart: 'M12 20.2S4 15.6 4 9.8A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8 2.2c0 5.8-8 10.4-8 10.4Z',
  compare: 'M4 8h15m0 0-4-4m4 4-4 4M20 16H5m0 0 4-4m-4 4 4 4',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20.5c.8-3.7 3.8-5.5 7.5-5.5s6.7 1.8 7.5 5.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  left: 'm14.5 5-7 7 7 7',
  right: 'm9.5 5 7 7-7 7',
  down: 'm6 9.5 6 6 6-6',
  home: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4Z',
  grid: 'M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z',
  share: 'M8 12.5v6.5h8.5v-6.5M12 15V4m0 0L8 8m4-4 4 4',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  shuffle: 'M4 7h3.5l9 10H20m0 0-2.5-2.5M20 17l-2.5 2.5M4 17h3.5l2.7-3M13.8 10l2.7-3H20m0 0-2.5-2.5M20 7l-2.5 2.5',
  pin: 'M9 4h6l-1 6 3.5 3.5h-11L10 10ZM12 13.5V20',
  play: 'M7.5 5v14l11-7Z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.5l3 1.8',
  filter: 'M4 6h16M7 12h10M10 18h4',
  plus: 'M12 5v14M5 12h14',
};

export default function Icon({ name, filled = false }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" data-filled={filled || undefined}>
      <path d={PATHS[name]} />
    </svg>
  );
}
