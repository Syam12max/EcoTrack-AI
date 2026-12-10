export const ECO_PALETTE = {
  forestDark: '#0f2438',
  forestMid: '#1d4ed8',
  forestLight: '#3b82f6',
  navyDark: '#0f2438',
  navyMid: '#1d4ed8',
  emerald: '#15803d',
  amber: '#b45309',
  coral: '#c2410c',
  crimson: '#b91c1c',
  slate: '#64748b'
};

export const ECO_SERIES_COLORS = [
  '#0f2438',
  '#1d4ed8',
  '#3b82f6',
  '#15803d',
  '#b45309',
  '#b91c1c',
  '#64748b'
];

export function buildBarLineOptions(theme, { horizontal = false, showLegend = false } = {}) {
  const isDark = theme === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(15, 23, 42, 0.06)';

  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    plugins: {
      legend: {
        display: showLegend,
        position: 'bottom',
        labels: { color: textColor, boxWidth: 12, padding: 14, font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: '#0f2438',
        titleColor: '#ffffff',
        bodyColor: '#e2e8f0',
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        ticks: { color: textColor, font: { size: 11 } },
        grid: { color: gridColor, drawBorder: false }
      },
      y: {
        beginAtZero: true,
        ticks: { color: textColor, precision: 0, font: { size: 11 } },
        grid: { color: gridColor, drawBorder: false }
      }
    }
  };
}

export function buildPieDoughnutOptions(theme) {
  const isDark = theme === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#334155';
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: textColor, boxWidth: 12, padding: 14, font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: '#0f2438',
        titleColor: '#ffffff',
        bodyColor: '#e2e8f0',
        padding: 10,
        cornerRadius: 8
      }
    }
  };
}
