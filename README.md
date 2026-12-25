<div align="center">

# 🌸 FLORAVERSE

### Discover the living flora of every latitude.

Explore the beauty of flowering plants from around the world through
interactive botanical experiences, immersive 3D visualisations, and
verified scientific datasets.

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)

[![Live Demo](https://img.shields.io/badge/Live%20Website-floraverse--7j8o.onrender.com-1B5E45?style=for-the-badge)](https://floraverse-7j8o.onrender.com/)

**Explore · Discover · Learn · Contribute**

[Live Website](https://floraverse-7j8o.onrender.com/) •
[Features](#-features) •
[Gallery](#-website-gallery) •
[Technology](#-technology-stack) •
[Installation](#-getting-started) •
[Architecture](#-system-architecture)

---

🌷 🌻 🌺 🪷 🌹 🪻 🌼

</div>

## 🌿 About Floraverse

Floraverse is a full-stack global botanical discovery platform that
brings together nature, technology, scientific information, and
interactive digital experiences.

From discovering exotic flowers across continents to exploring
botanical structures through interactive 3D models, Floraverse
makes botanical knowledge more accessible, engaging, and immersive.

The platform combines verified botanical information with modern
web technologies to create a digital ecosystem for nature lovers,
students, researchers, and botanical enthusiasts.

---

## 🌍 Botanical Explorer

<div align="center">

| 🌸 Flower Species | 🌎 Countries | 🌿 Families |
|:---:|:---:|:---:|
| **523** | **59** | **129** |
| **411 Genera** | **6 Continents** | **10 Procedural 3D Models** |

</div>

Explore a growing collection of flowering plants supported by
botanical datasets and geographical occurrence information.

- Scientific and common flower names
- Botanical taxonomy
- Geographic distribution
- Flower photographs
- Habitat information
- Source attribution
- Interactive species exploration

---

## 🌺 Website Gallery

### 🏡 Home — Discover nature digitally

A minimal botanical-inspired interface with elegant typography,
soft natural colours, immersive floral visuals, and interactive
experiences.

[![Floraverse Homepage](docs/images/homepage.png)](https://floraverse-7j8o.onrender.com/)

**[Open Floraverse Homepage →](https://floraverse-7j8o.onrender.com/)**

### 🌸 Encyclopedia — Explore the floral world

Discover flowering plants through advanced search, botanical
information, and interactive filtering.

[![Flower Encyclopedia](docs/images/encyclopedia.png)](https://floraverse-7j8o.onrender.com/encyclopedia)

### 🗺️ Atlas — Flowers across the world

Explore the geographical distribution of flowering plants through
an interactive botanical map.

[![Floraverse Atlas](docs/images/atlas.png)](https://floraverse-7j8o.onrender.com/atlas)

### 🪷 Interactive 3D Conservatory

Experience flowers beyond traditional photographs with interactive
3D botanical visualisations.

[![Interactive 3D Flower Viewer](docs/images/flower-3d.png)](https://floraverse-7j8o.onrender.com/species/nelumbo-nucifera)

### 🌙 Light and dark experiences

Enjoy a nature-inspired interface featuring:

- Elegant light mode
- Premium dark mode
- Soft green interactive cursor glow
- Bold golden cursor glow
- Smooth animations
- Responsive layouts

[![Floraverse Dark Mode](docs/images/dark-mode.png)](https://floraverse-7j8o.onrender.com/)

---

## ✨ Features

<table>
<tr>
<td width="50%">

### 🌸 Global Flower Encyclopedia

Explore flowering plants from different countries, families,
and botanical classifications.

</td>
<td width="50%">

### 🌍 Interactive World Atlas

Discover geographical flower distribution through an
interactive botanical map.

</td>
</tr>
<tr>
<td>

### 🔍 Advanced Search & Filtering

Search using common names, scientific names, countries,
and botanical families.

</td>
<td>

### 🪷 Interactive 2D & 3D Flowers

Explore flower photographs and available interactive
3D models with rotation and zoom controls.

</td>
</tr>
<tr>
<td>

### ❤️ Personal Favourites

Save favourite flower species to your personal collection.

</td>
<td>

### 🌱 Community Contributions

Submit regional flower information and photographs
to expand botanical discovery.

</td>
</tr>
<tr>
<td>

### 🔐 Secure Authentication

Secure user registration, Google authentication,
and role-based access control.

</td>
<td>

### 🛡️ Admin Dashboard

Manage botanical records, community submissions,
users, and platform administration.

</td>
</tr>
<tr>
<td>

### 📱 Responsive Experience

Designed for mobile, tablet, laptop,
and desktop devices.

</td>
<td>

### 🌙 Interactive Themes

Elegant light and dark themes with
custom animated cursor effects.

</td>
</tr>
</table>

---

## 🌼 Technology Stack

### Frontend

- React
- TypeScript
- Three.js
- Responsive UI
- Interactive animations
- 2D and 3D visualisations

### Backend & Database

- Node.js
- Firebase Authentication
- Firestore
- Supabase
- REST APIs
- Role-based access control

### Botanical Data Sources

| Source | Purpose |
|---|---|
| [World Flora Online](https://www.worldfloraonline.org/) | Botanical taxonomy and accepted species |
| [GBIF](https://www.gbif.org/) | Global biodiversity and occurrence information |

### Development & Testing

- Google AI Studio
- Automated unit testing
- TypeScript validation
- API security testing
- Responsive design testing
- Production build validation

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User / Administrator] --> B[React + TypeScript Frontend]

    B --> C[Botanical Explorer]
    B --> D[Interactive 3D Viewer]
    B --> E[Community Submissions]
    B --> F[Authentication]

    C --> G[Backend APIs]
    D --> G
    E --> G

    F --> H[Firebase Authentication]
    G --> I[Firestore]
    G --> J[Supabase Storage]
    G --> K[World Flora Online]
    G --> L[GBIF]

    H --> M[Role-Based Access]
    M --> N[Protected Admin Dashboard]
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Firebase project
- Supabase project
- Required environment variables

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd Floraverse
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file using the variables required by the project.

```env
# Add your Firebase, Supabase and backend
# configuration here using your project's variable names.
```

> Never commit secret keys, private credentials, or
> production environment variables to GitHub.

### 4. Start the development server

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build
```

---

## 📂 Project Structure

```text
Floraverse/
│
├── public/          # Public assets and botanical resources
├── src/             # Frontend components and application
├── server/          # Backend APIs and security logic
├── data/            # Botanical datasets
├── scripts/         # Data processing and utilities
├── package.json     # Project dependencies
└── README.md
```

---

## 🔒 Security

Floraverse incorporates security practices including:

- Protected administrative routes
- Server-side authentication verification
- Role-based access control
- Database security rules
- Secure storage permissions
- Input validation
- Protected API endpoints
- Secure environment variable management

---

## 🧪 Testing & Quality

The project has undergone automated and manual
development-stage testing.

| Test | Status |
|---|---|
| TypeScript validation | Passed |
| Production build | Passed |
| Unit tests | 32 passed |
| Botanical data integrity | Verified |
| API authentication checks | Verified |
| Responsive viewport testing | Passed |
| Chromium testing | Passed |

Additional production authentication, storage,
and cross-browser checks should be completed
before public deployment.

---

## 🌱 Future Enhancements

- 🤖 AI-powered flower identification
- 🌿 AI botanical assistant
- 🪴 Personal digital garden
- 🌍 Flower discovery passport
- 🏆 Botanical discovery achievements
- 🌸 Expanded global flower collection
- 🗣️ Multilingual flower names
- 📸 Advanced community contributions
- 🔬 Enhanced botanical research tools
- 🌺 More interactive 3D flower species

---

## 🎯 Vision

To create an immersive digital botanical ecosystem
where technology and nature come together, making
the world's floral diversity accessible to everyone.

Floraverse is more than a flower encyclopedia —
it is a growing digital space for botanical
discovery, education, exploration, and conservation awareness.

---

## 📜 Data Attribution

Botanical information and geographical occurrence
data are sourced from publicly available botanical
datasets, including World Flora Online and GBIF.

Individual photographs and external resources
should be used according to their respective
licensing and attribution requirements.

---

<div align="center">

### 🌸 Discover. Explore. Bloom. 🌸

*Every flower tells a story.*

**Built with technology. Inspired by nature.**

🌷 🌻 🌺 🪷 🌹 🪻 🌼

</div>
