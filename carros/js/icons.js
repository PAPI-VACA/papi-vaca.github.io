// Los iconos del juego, de línea, para el carrusel y el taller.
const D = {
  bandera: 'M5 3v18M5 4h14l-3 4 3 4H5', copa: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v4M8 20h8', garaje: 'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10', rayo: 'M13 2 5 13h6l-1 9 8-12h-6z',
  mapa: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', libro: 'M4 5h16v14H4zM8 9h8M8 13h5', tuerca: 'M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2',
  carro: 'M4 12l2-5h12l2 5v5H4zM4 12h16M7 17v2M17 17v2M7 14.500h1.500M15.500 14.500H17', spray: 'M9 9h6v12H9zM10 9V6h4v3M12 6V4M16 4h1M18 3h1M18 6h1', llama: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 1.500 1 2 2 2 3 1-2 1-4 1-7z',
  rin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 3v7M12 14v7M3.600 9l6.600 2.300M13.800 12.700l6.600 2.300M20.400 9l-6.600 2.300M10.200 12.700l-6.600 2.300', ala: 'M3 8h18v3H3zM7 11v6M17 11v6M4 6v7M20 6v7', neon: 'M4 9l2-3h12l2 3v4H4zM6 13v2M18 13v2M3 19h18M6 21.500h12',
  faro: 'M4 7h7a5 5 0 0 1 0 10H4zM18 8l3-1M18.500 12H22M18 16l3 1', estrella: 'M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z', motor: 'M6 9h8l3 3h3v6h-3l-2 2H8l-2-3H3v-5h3zM9 9V5M7 5h6',
};
export const icono = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${D[id] || D.estrella}"/></svg>`;
