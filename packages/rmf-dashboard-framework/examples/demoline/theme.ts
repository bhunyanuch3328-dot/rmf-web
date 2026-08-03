import { createTheme } from '@mui/material';

// Design tokens lifted from the navy/blue "Demo line FMS" mockup
// (rmf_dashboard_redesign, 2nd screenshot — sidebar/stat-card layout, colors only for now).
const voidBg = '#010D1D';
const panel = '#0B1729';
const panel2 = '#010D1E';
const line = 'rgba(255,255,255,.06)';
const lineStrong = 'rgba(255,255,255,.10)';
const blue = '#0B7BF5';
const green = '#55A028';
const red = '#E23B4D';
const text = '#E8EDF2';
const textDim = '#94A3B8';
const textFaint = '#5B6B80';

const displayFont = '"Space Grotesk", sans-serif';
const bodyFont = '"Inter", sans-serif';

export const rmfDarkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: blue, contrastText: '#FFFFFF' },
    secondary: { main: green, contrastText: panel2 },
    error: { main: red },
    success: { main: green },
    background: { default: voidBg, paper: panel },
    text: { primary: text, secondary: textDim, disabled: textFaint },
    divider: line,
  },
  // NOTE: keep this at MUI's default (4). `Window.tsx` does
  // `sx={{ borderRadius: theme.shape.borderRadius }}`, and MUI's `sx` prop
  // treats a bare number as a *multiplier* of theme.shape.borderRadius
  // itself, i.e. the effective radius becomes borderRadius^2 px. At the
  // default of 4 that's a reasonable 16px; raising it here blows up window
  // title bars into huge pill shapes that clip the title text. The
  // mockup's larger (~10px) corners are applied per-component instead,
  // via explicit pixel values in `components` below and in new components.
  typography: {
    fontFamily: bodyFont,
    h1: { fontFamily: displayFont },
    h2: { fontFamily: displayFont },
    h3: { fontFamily: displayFont },
    h4: { fontFamily: displayFont },
    h5: { fontFamily: displayFont },
    h6: { fontFamily: displayFont },
    subtitle1: { fontFamily: displayFont },
    subtitle2: { fontFamily: displayFont },
    button: { fontFamily: displayFont, fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '::-webkit-scrollbar': { width: 6 },
        '::-webkit-scrollbar-thumb': { background: lineStrong, borderRadius: 3 },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: panel2,
          backgroundImage: 'none',
          borderBottom: `1px solid ${line}`,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiButton: {
      styleOverrides: {
        contained: {
          borderRadius: '8px',
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none', filter: 'brightness(1.1)' },
        },
      },
    },
  },
});

export default rmfDarkTheme;
