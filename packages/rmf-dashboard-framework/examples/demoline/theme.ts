import { createTheme } from '@mui/material';

// Design tokens lifted from the "Fleet Control" mockup.
const voidBg = '#0A0E14';
const panel = '#111823';
const panel2 = '#0D131C';
const line = 'rgba(255,255,255,.06)';
const lineStrong = 'rgba(255,255,255,.10)';
const amber = '#F2A93B';
const cyan = '#5EEAD4';
const red = '#FB7185';
const text = '#E8EDF2';
const textDim = '#8A97A8';
const textFaint = '#4E5A6B';

const displayFont = '"Space Grotesk", sans-serif';
const bodyFont = '"Inter", sans-serif';

export const rmfDarkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: amber, contrastText: '#1A1204' },
    secondary: { main: cyan, contrastText: panel2 },
    error: { main: red },
    success: { main: cyan },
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
