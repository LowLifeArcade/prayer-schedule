export function useTheme() {
    const theme = useCookie('theme', { default: () => 'system' });

    function applyTheme(value: string) {
        if (value === 'system') {
            document.documentElement.removeAttribute('data-theme');
        } else {
            document.documentElement.setAttribute('data-theme', value);
        }
    }

    function setTheme(value: 'light' | 'dark' | 'system') {
        theme.value = value;
        applyTheme(value);
    }

    return { theme, setTheme, applyTheme };
}
