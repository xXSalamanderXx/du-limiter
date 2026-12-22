/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./src/index.html', './src/renderer.js', './src/guide.js'],
    // Themes toggle the `dark` class on <html>; the old CDN build defaulted to the OS
    // preference instead, which made light themes use dark hover colours on dark desktops.
    darkMode: 'class',
    theme: {
        extend: {
            fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
            colors: {
                themebg: 'var(--bg-main)',
                themecard: 'var(--bg-card)',
                themeborder: 'var(--bg-border)',
                themetext: 'var(--text-main)',
                thememuted: 'var(--text-muted)',
                themeprimary: 'var(--primary)',
                themehover: 'var(--primary-hover)',
                themeptext: 'var(--primary-text)'
            }
        }
    },
    plugins: []
};
