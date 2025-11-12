# HealthVault - Health Management Web Application

A modern, user-friendly health management web application built with React. HealthVault helps patients and families manage medical records, medications, appointments, and emergency information all in one place.

## 🌟 Features

### 1. **Authentication & User Management**
- Secure login and signup with form validation
- Multi-profile support for family members
- Profile management with health information

### 2. **Dashboard**
- Overview of recent medical reports with AI-generated summaries
- Upcoming medication reminders
- Appointments and notifications
- Interactive cards and statistics
- Quick action buttons

### 3. **Medical Report Management**
- Drag-and-drop file upload for PDFs and images
- Display uploaded reports with extracted text
- Status indicators (processed vs unprocessed)
- AI-powered report summarization
- View detailed report information

### 4. **Medication Reminders**
- Add, edit, and delete medications
- Set dosage, frequency, and timing
- Track medication progress
- Active/inactive medication management
- Visual progress indicators

### 5. **Health Calendar**
- Monthly calendar view
- Color-coded events (medications, appointments, vaccinations)
- Today's schedule sidebar
- Upcoming events list
- Mark events as completed
- Event type legend

### 6. **Emergency SOS**
- Prominent SOS button on all pages
- Emergency contact management
- Quick access to emergency services (911, Poison Control)
- Medical information display (blood type, allergies, conditions)
- Emergency instruction cards
- Insurance information

## 🎨 Design Features

- **Modern UI**: Clean, professional design with gradient accents
- **Responsive**: Fully responsive layout for desktop, tablet, and mobile
- **Color Scheme**: 
  - Primary: Indigo (#4F46E5)
  - Secondary: Green (#10B981)
  - Danger: Red (#EF4444)
  - Warning: Amber (#F59E0B)
  - Info: Blue (#3B82F6)
- **Animations**: Smooth transitions and hover effects
- **Accessibility**: Clear labels, readable fonts, and proper contrast

## 🚀 Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

1. **Navigate to the project directory:**
   ```bash
   cd C:\Users\prajw\Desktop\mini-project
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm start
   ```

4. **Open your browser:**
   Navigate to `http://localhost:3000`

### Build for Production

```bash
npm run build
```

This creates an optimized production build in the `build` folder.

## 📁 Project Structure

```
mini-project/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   ├── Navbar.js
│   │   ├── Navbar.css
│   │   ├── SOSButton.js
│   │   └── SOSButton.css
│   ├── pages/
│   │   ├── Login.js
│   │   ├── Signup.js
│   │   ├── Auth.css
│   │   ├── Dashboard.js
│   │   ├── Dashboard.css
│   │   ├── Profiles.js
│   │   ├── Profiles.css
│   │   ├── Reports.js
│   │   ├── Reports.css
│   │   ├── Medications.js
│   │   ├── Medications.css
│   │   ├── Calendar.js
│   │   ├── Calendar.css
│   │   ├── Emergency.js
│   │   └── Emergency.css
│   ├── App.js
│   ├── App.css
│   ├── index.js
│   └── index.css
├── package.json
└── README.md
```

## 🔐 Authentication

The application uses localStorage for demo purposes. In production, you should implement:
- Backend API with secure authentication
- JWT tokens or session management
- Password hashing
- OAuth integration

### Demo Credentials

You can create a new account through the signup page. All data is stored locally in your browser.

## 📱 Pages Overview

### Login & Signup
- Beautiful gradient background with animated shapes
- Form validation with error messages
- Social login buttons (UI only)
- Responsive design

### Dashboard
- Statistics cards showing key metrics
- Recent medical reports with AI summaries
- Today's medication schedule
- Upcoming appointments
- Health tips
- Quick action buttons

### Profiles
- Main user profile with detailed information
- Family member management
- Add/edit/delete family profiles
- Health information for each member

### Reports
- Upload medical reports (drag & drop or file select)
- View all reports with status indicators
- AI-generated summaries for processed reports
- Detailed report view with extracted text
- Download and share options

### Medications
- Active and inactive medication lists
- Add/edit/delete medications
- Multiple time slots per medication
- Progress tracking
- Medication details (dosage, frequency, instructions)

### Calendar
- Monthly calendar view
- Color-coded events by type
- Today's schedule sidebar
- Upcoming events list
- Mark events as completed
- Event type legend

### Emergency
- Quick access to emergency services
- Emergency contact management
- Medical information display
- Emergency instruction cards
- Insurance information

## 🎯 Key Components

### Navbar
- Responsive navigation with mobile menu
- User profile dropdown
- Notification indicator
- Active page highlighting
- Gradient background

### SOS Button
- Fixed position floating button
- Confirmation modal
- Pulse animation
- Emergency alert simulation

## 🛠️ Technologies Used

- **React 18.2.0**: UI library
- **React Router DOM 6.20.0**: Routing
- **CSS3**: Styling with custom properties
- **LocalStorage**: Data persistence (demo)

## 🎨 UI/UX Features

- **Smooth Animations**: Fade-in, slide-in, and hover effects
- **Loading States**: Spinners and skeleton screens
- **Empty States**: Helpful messages when no data exists
- **Modals**: For forms and detailed views
- **Toast Notifications**: Success/error messages
- **Badges**: Status indicators
- **Cards**: Organized content display
- **Gradients**: Modern visual appeal

## 📊 Data Management

Currently uses localStorage for demo purposes. Data structure:

```javascript
// Users
localStorage.setItem('users', JSON.stringify([...]));

// Current User
localStorage.setItem('currentUser', JSON.stringify({...}));

// Profiles
localStorage.setItem('profiles', JSON.stringify([...]));
```

## 🔮 Future Enhancements

- Backend API integration
- Real AI-powered report analysis
- Push notifications
- Telemedicine integration
- Health tracking charts
- Export reports as PDF
- Multi-language support
- Dark mode
- Biometric authentication
- Wearable device integration

## 🐛 Known Issues

- File upload is UI only (no actual file processing)
- AI summaries are static demo data
- No real-time notifications
- Calendar events are hardcoded

## 📝 License

This project is for educational purposes.

## 👥 Support

For support, please contact the development team.

## 🙏 Acknowledgments

- Icons: Emoji-based for simplicity
- Design inspiration: Modern healthcare applications
- Color palette: Tailwind CSS inspired

---

**Built with ❤️ for better health management**