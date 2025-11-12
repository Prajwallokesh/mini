# Repository Reference

## Project Overview
- **Name**: HealthVault
- **Type**: React-based health management web application
- **Purpose**: Provide patients and families with tools to manage medical records, medications, appointments, reports, and emergency information.

## Tech Stack
- **Frontend Framework**: React (JavaScript, functional components, hooks)
- **Styling**: CSS modules via component/page-specific `.css` files (e.g., `Dashboard.css`, `Navbar.css`)
- **State Management**: Local component state with `useState`; some data persisted in `localStorage`
- **Routing**: React Router (`react-router-dom`)
- **Build Tooling**: Create React App defaults (npm scripts)

## Key Directories
- `src/components/`: Reusable UI components such as `Navbar`, `HealthAI`, and `SOSButton`.
- `src/pages/`: Page-level components (Dashboard, Reports, Medications, etc.) with paired CSS files.
- `public/`: Static assets and HTML template.

## Important Files
- `src/App.js`: Main application component handling routing and layout.
- `src/pages/Dashboard.js`: Central dashboard view with cards for appointments, recent documents, quick actions, etc.
- `src/components/Navbar.js`: Top navigation bar with profile menu and notifications.
- `src/pages/Reports.js`: Report upload and management UI.

## Data Handling
- **Persistence**: `localStorage` used for demo authentication users and potentially other temporary data.
- **API Simulation**: Some components simulate API calls with `setTimeout` for loading states.

## Development Scripts
- `npm start`: Run development server (CRA default).
- `npm test`: Run test suite.
- `npm run build`: Create production build.

## Notes
- UI emphasizes gradients, rounded cards, and responsive layout.
- Multiple project documentation files (`README.md`, `FEATURE_GUIDE.md`, etc.) explain available features and enhancements.
- Ensure paths are absolute when working within the IDE integration.