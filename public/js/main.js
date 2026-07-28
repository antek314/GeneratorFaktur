// Automatyczne zamykanie alertów po 5 sekundach
document.addEventListener('DOMContentLoaded', function() {
  const alerts = document.querySelectorAll('.alert:not(.alert-permanent)');
  alerts.forEach(alert => {
    setTimeout(() => {
      alert.classList.remove('show');
      setTimeout(() => alert.remove(), 300);
    }, 5000);
  });
  
  // Tooltipy Bootstrap (jeśli są)
  const tooltips = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  tooltips.forEach(el => new bootstrap.Tooltip(el));
});

// Funkcja pomocnicza do formatowania waluty
function formatCurrency(amount) {
  return amount.toFixed(2) + ' zł';
}

// Funkcja do generowania losowego ID (dla demo)
function generateId() {
  return Math.random().toString(36).substr(2, 9);
}