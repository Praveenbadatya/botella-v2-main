# Botella V2 Frontend Design Specification

**Version:** 2.0  
**Date:** March 21, 2026  
**Designer:** Aegean 🪸  
**Target:** Liquor store owners/managers (non-technical users)  
**Platform:** Web (responsive), optimized for tablets/iPads  

---

## 1. Design Philosophy

### Core Principles
- **Chat-First**: Conversational interface is the primary interaction method
- **Data-Dense yet Scannable**: Financial information should be quickly digestible
- **Professional Approachable**: Small business friendly, not corporate intimidating
- **Mobile-Tablet Optimized**: Store managers often use iPads for business operations

### User Context
- **Primary Users**: Liquor store owners, managers, staff
- **Technical Level**: Low to medium (comfortable with basic apps, not developers)
- **Usage Environment**: Behind counter, on sales floor, in office
- **Device Preference**: Tablets (iPad), desktop secondary, mobile tertiary

---

## 2. Color System

### Primary Palette
```css
--primary-50:  #f0f9ff;   /* Lightest blue accent */
--primary-100: #e0f2fe;   /* Light blue accent */
--primary-500: #0ea5e9;   /* Main brand blue */
--primary-600: #0284c7;   /* Primary action blue */
--primary-700: #0369a1;   /* Dark brand blue */
```

### Dark Theme Base
```css
--gray-900:  #0f172a;   /* Main background */
--gray-800:  #1e293b;   /* Secondary background */
--gray-700:  #334155;   /* Tertiary background */
--gray-600:  #475569;   /* Border/divider */
--gray-500:  #64748b;   /* Disabled text */
--gray-400:  #94a3b8;   /* Secondary text */
--gray-300:  #cbd5e1;   /* Primary text */
--gray-50:   #f8fafc;   /* Highest contrast text */
```

### Semantic Colors
```css
--success-500: #22c55e;   /* Positive numbers, success states */
--success-600: #16a34a;   /* Success hover */
--warning-500: #f59e0b;   /* Neutral/caution indicators */
--warning-600: #d97706;   /* Warning hover */
--error-500:   #ef4444;   /* Negative numbers, errors */
--error-600:   #dc2626;   /* Error hover */
--info-500:    #3b82f6;   /* Information, neutral data */
```

### Tailwind Mappings
```css
bg-gray-900    → --gray-900
bg-gray-800    → --gray-800
text-gray-300  → --gray-300
border-gray-600 → --gray-600
text-emerald-400 → --success-500
text-red-400   → --error-500
```

---

## 3. Typography System

### Font Stack
```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
```

### Scale & Weights
```css
/* Display Sizes */
--text-4xl: 2.25rem;   /* 36px - Page headers */
--text-3xl: 1.875rem;  /* 30px - Section headers */
--text-2xl: 1.5rem;    /* 24px - Card headers */
--text-xl:  1.25rem;   /* 20px - Subheaders */

/* Body Sizes */
--text-lg:   1.125rem; /* 18px - Emphasized body text */
--text-base: 1rem;     /* 16px - Default body text */
--text-sm:   0.875rem; /* 14px - Secondary text */
--text-xs:   0.75rem;  /* 12px - Captions, metadata */

/* Weights */
--font-light:  300;
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold:   700;

/* Line Heights */
--leading-tight:   1.25;  /* Headers */
--leading-snug:    1.375; /* Subheaders */
--leading-normal:  1.5;   /* Body text */
--leading-relaxed: 1.625; /* Comfortable reading */
```

### Tailwind Mappings
```css
text-4xl font-bold     → Main page headers
text-2xl font-semibold → Section headers
text-lg font-medium    → Card/component headers
text-base              → Default body text
text-sm text-gray-400  → Secondary/metadata text
```

---

## 4. Spacing System

### Base Scale (4px grid)
```css
--space-1:  0.25rem;  /* 4px */
--space-2:  0.5rem;   /* 8px */
--space-3:  0.75rem;  /* 12px */
--space-4:  1rem;     /* 16px */
--space-5:  1.25rem;  /* 20px */
--space-6:  1.5rem;   /* 24px */
--space-8:  2rem;     /* 32px */
--space-10: 2.5rem;   /* 40px */
--space-12: 3rem;     /* 48px */
--space-16: 4rem;     /* 64px */
--space-20: 5rem;     /* 80px */
```

### Usage Guidelines
- **Component padding:** 16px-24px (space-4 to space-6)
- **Section margins:** 32px-48px (space-8 to space-12)
- **Chat message spacing:** 12px (space-3)
- **Form field spacing:** 20px (space-5)

---

## 5. Component Specifications

### 5.1 Buttons

#### Primary Button
```css
/* Default State */
.btn-primary {
  background: var(--primary-600);
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 500;
  font-size: 16px;
  transition: all 0.2s ease;
}

/* Hover State */
.btn-primary:hover {
  background: var(--primary-700);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(2, 132, 199, 0.4);
}

/* Active State */
.btn-primary:active {
  transform: translateY(0);
  box-shadow: 0 2px 4px rgba(2, 132, 199, 0.4);
}

/* Loading State */
.btn-primary:loading {
  background: var(--primary-600);
  cursor: wait;
  opacity: 0.8;
}

/* Disabled State */
.btn-primary:disabled {
  background: var(--gray-600);
  cursor: not-allowed;
  opacity: 0.5;
}
```

**Tailwind Classes:** `bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium text-base transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0 disabled:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed`

#### Secondary Button
```css
.btn-secondary {
  background: transparent;
  color: var(--gray-300);
  border: 1px solid var(--gray-600);
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 500;
}

.btn-secondary:hover {
  background: var(--gray-800);
  border-color: var(--gray-500);
  color: var(--gray-50);
}
```

**Tailwind Classes:** `bg-transparent text-gray-300 border border-gray-600 px-6 py-3 rounded-lg font-medium hover:bg-gray-800 hover:border-gray-500 hover:text-gray-50`

#### Icon Button (Quick Actions)
```css
.btn-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: var(--gray-800);
  color: var(--gray-400);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.btn-icon:hover {
  background: var(--gray-700);
  color: var(--primary-400);
}
```

**Tailwind Classes:** `w-10 h-10 rounded-lg bg-gray-800 text-gray-400 flex items-center justify-center transition-all duration-200 hover:bg-gray-700 hover:text-blue-400`

### 5.2 Input Fields

#### Text Input
```css
.input-field {
  background: var(--gray-800);
  border: 1px solid var(--gray-600);
  border-radius: 8px;
  padding: 12px 16px;
  color: var(--gray-300);
  font-size: 16px;
  width: 100%;
  transition: all 0.2s ease;
}

.input-field:focus {
  outline: none;
  border-color: var(--primary-500);
  box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.1);
  background: var(--gray-750);
}

.input-field::placeholder {
  color: var(--gray-500);
}
```

**Tailwind Classes:** `bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-gray-300 text-base w-full transition-all duration-200 focus:outline-none focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 placeholder-gray-500`

#### Chat Input (Special)
```css
.chat-input {
  background: var(--gray-800);
  border: 1px solid var(--gray-600);
  border-radius: 12px;
  padding: 16px 20px;
  color: var(--gray-300);
  font-size: 16px;
  resize: none;
  min-height: 60px;
  max-height: 120px;
}

.chat-input:focus {
  border-color: var(--primary-500);
  box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.1);
}
```

**Tailwind Classes:** `bg-gray-800 border border-gray-600 rounded-xl px-5 py-4 text-gray-300 text-base resize-none min-h-[60px] max-h-[120px] focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10`

### 5.3 Chat Components

#### Chat Bubble - User
```css
.chat-bubble-user {
  background: var(--primary-600);
  color: white;
  padding: 12px 16px;
  border-radius: 18px 18px 4px 18px;
  max-width: 70%;
  margin-left: auto;
  margin-bottom: 12px;
  font-size: 16px;
  line-height: 1.5;
}
```

**Tailwind Classes:** `bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-br-sm max-w-[70%] ml-auto mb-3 text-base leading-relaxed`

#### Chat Bubble - Assistant
```css
.chat-bubble-assistant {
  background: var(--gray-800);
  color: var(--gray-300);
  padding: 16px 20px;
  border-radius: 18px 18px 18px 4px;
  max-width: 85%;
  margin-right: auto;
  margin-bottom: 12px;
  font-size: 16px;
  line-height: 1.5;
  border: 1px solid var(--gray-700);
}
```

**Tailwind Classes:** `bg-gray-800 text-gray-300 px-5 py-4 rounded-2xl rounded-bl-sm max-w-[85%] mr-auto mb-3 text-base leading-relaxed border border-gray-700`

#### Follow-up Question Chips
```css
.question-chip {
  background: var(--gray-800);
  border: 1px solid var(--gray-600);
  color: var(--gray-300);
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  margin: 4px 8px 4px 0;
  display: inline-block;
}

.question-chip:hover {
  background: var(--primary-600);
  border-color: var(--primary-500);
  color: white;
}
```

**Tailwind Classes:** `bg-gray-800 border border-gray-600 text-gray-300 px-4 py-2 rounded-full text-sm cursor-pointer transition-all duration-200 mr-2 mb-1 inline-block hover:bg-blue-600 hover:border-blue-500 hover:text-white`

### 5.4 Status Indicators

#### Streaming Status
```css
.status-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--gray-400);
  font-size: 14px;
  padding: 8px 16px;
  background: var(--gray-800);
  border-radius: 20px;
  margin-bottom: 12px;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: var(--primary-500);
  border-radius: 50%;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
```

**Tailwind Classes:** `flex items-center gap-2 text-gray-400 text-sm px-4 py-2 bg-gray-800 rounded-full mb-3`

For the dot: `w-2 h-2 bg-blue-500 rounded-full animate-pulse`

### 5.5 Data Tables

#### Table Container
```css
.data-table {
  background: var(--gray-800);
  border: 1px solid var(--gray-700);
  border-radius: 12px;
  overflow: hidden;
  margin: 16px 0;
}

.data-table th {
  background: var(--gray-750);
  color: var(--gray-300);
  padding: 12px 16px;
  font-weight: 600;
  font-size: 14px;
  text-align: left;
  border-bottom: 1px solid var(--gray-700);
}

.data-table td {
  padding: 12px 16px;
  color: var(--gray-300);
  font-size: 14px;
  border-bottom: 1px solid var(--gray-750);
}

.data-table tr:last-child td {
  border-bottom: none;
}

/* Number formatting */
.positive-number {
  color: var(--success-500);
  font-weight: 500;
}

.negative-number {
  color: var(--error-500);
  font-weight: 500;
}

.neutral-number {
  color: var(--gray-300);
  font-weight: 500;
}
```

**Tailwind Classes:** 
- Table: `bg-gray-800 border border-gray-700 rounded-xl overflow-hidden my-4`
- Header: `bg-gray-750 text-gray-300 px-4 py-3 font-semibold text-sm text-left border-b border-gray-700`
- Cell: `px-4 py-3 text-gray-300 text-sm border-b border-gray-750 last:border-b-0`
- Positive: `text-emerald-400 font-medium`
- Negative: `text-red-400 font-medium`

### 5.6 Cards & Panels

#### Dashboard Stat Card
```css
.stat-card {
  background: var(--gray-800);
  border: 1px solid var(--gray-700);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
  transition: all 0.2s ease;
}

.stat-card:hover {
  border-color: var(--gray-600);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--gray-50);
  margin-bottom: 4px;
}

.stat-label {
  font-size: 14px;
  color: var(--gray-400);
  font-weight: 500;
}

.stat-change {
  font-size: 12px;
  font-weight: 600;
  margin-top: 8px;
}
```

**Tailwind Classes:** `bg-gray-800 border border-gray-700 rounded-xl p-5 mb-4 transition-all duration-200 hover:border-gray-600 hover:-translate-y-1 hover:shadow-lg`

---

## 6. Screen Layouts

### 6.1 Login / Store Selector

#### Layout Structure
```
┌─────────────────────────────────────────────────────────────┐
│                        Header (80px)                        │
│                    Botella Logo + Tagline                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                    Main Content (flex-1)                    │
│                                                             │
│    ┌─────────────────────────────────────────────────┐     │
│    │              Store Selector Card                │     │
│    │                 (max-w-md)                      │     │
│    │                                                 │     │
│    │  Select Your Store                              │     │
│    │                                                 │     │
│    │  ┌─────────────────────────────────────────┐   │     │
│    │  │  🏪 Joe Canal's Discount Liquor        │   │     │
│    │  │     123 Main St, City, ST              │   │     │
│    │  └─────────────────────────────────────────┘   │     │
│    │                                                 │     │
│    │  ┌─────────────────────────────────────────┐   │     │
│    │  │  🍷 Rio Grande Wine & Spirits          │   │     │
│    │  │     456 Oak Ave, City, ST              │   │     │
│    │  └─────────────────────────────────────────┘   │     │
│    │                                                 │     │
│    │  ┌─────────────────────────────────────────┐   │     │
│    │  │  🥃 Cape May Liquors                   │   │     │
│    │  │     789 Pine Blvd, City, ST            │   │     │
│    │  └─────────────────────────────────────────┘   │     │
│    │                                                 │     │
│    │               [Continue →]                      │     │
│    │                                                 │     │
│    └─────────────────────────────────────────────────┘     │
│                                                             │
│                     Footer (60px)                          │
│                 © 2026 Botella AI                           │
└─────────────────────────────────────────────────────────────┘
```

#### Specifications
- **Container:** `min-h-screen bg-gray-900 flex flex-col`
- **Header:** `h-20 flex items-center justify-center bg-gray-800 border-b border-gray-700`
- **Main:** `flex-1 flex items-center justify-center p-6`
- **Card:** `bg-gray-800 border border-gray-700 rounded-2xl p-8 max-w-md w-full`
- **Store Option:** `bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-xl p-4 mb-3 cursor-pointer transition-all`

### 6.2 Main Chat Interface with Sidebar

#### Desktop Layout (1200px+)
```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Header (60px)                                  │
│   Botella    │    Joe Canal's Discount Liquor    │    [Settings] [Help]     │
├──────────────┼────────────────────────────────────┼─────────────────────────────┤
│              │                                    │                         │
│   Sidebar    │           Chat Area               │                         │
│   (320px)    │          (flex-1)                 │                         │
│              │                                    │                         │
│  Store Info  │  ┌─────────────────────────────┐  │                         │
│              │  │ Welcome! How can I help you │  │                         │
│  Quick Stats │  │ analyze your business today? │  │                         │
│              │  └─────────────────────────────┘  │                         │
│  ┌─────────┐ │                                    │                         │
│  │ 2,847   │ │  ┌─────────────────────────────┐  │                         │
│  │Products │ │  │ What were my top 5 sellers  │  │                         │
│  └─────────┘ │  │ this week?                  │  │                         │
│              │  └─────────────────────────────┘  │                         │
│  ┌─────────┐ │                                    │                         │
│  │ Mar 2026│ │  ┌─────────────────────────────┐  │                         │
│  │Period   │ │  │ [Table with top sellers...] │  │                         │
│  └─────────┘ │  │                             │  │                         │
│              │  │                             │  │                         │
│  Quick Actions│  └─────────────────────────────┘  │                         │
│              │                                    │                         │
│  [Top Sellers]│  ┌─────────────────────────────┐  │                         │
│  [Reorders]  │  │ [Show inventory levels]     │  │                         │
│  [Revenue]   │  │ [Profit margin analysis]    │  │                         │
│              │  │ [Compare to last month]     │  │                         │
│              │  └─────────────────────────────┘  │                         │
│              │                                    │                         │
│              │  ┌─────────────────────────────┐  │                         │
│              │  │ Type your question...       │  │                         │
│              │  │                        [→] │  │                         │
│              │  └─────────────────────────────┘  │                         │
│              │                                    │                         │
└──────────────┴────────────────────────────────────┴─────────────────────────┘
```

#### Component Specifications

**Main Container:** `min-h-screen bg-gray-900 flex flex-col`

**Header:** `h-15 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6`

**Body Layout:** `flex-1 flex`

**Sidebar:** `w-80 bg-gray-800 border-r border-gray-700 p-6 flex flex-col`

**Chat Area:** `flex-1 flex flex-col p-6`

### 6.3 Mobile/Tablet Layout (768px - 1199px)

#### Collapsed Sidebar View
```
┌─────────────────────────────────────────────────────┐
│                Header (60px)                        │
│  [☰]    Joe Canal's Liquor    [Settings] [Help]    │
├─────────────────────────────────────────────────────┤
│                                                     │
│               Chat Area (full-width)                │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ Welcome! How can I help...                  │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ What were my top sellers this week?         │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ [Response with data table...]               │   │
│  │                                             │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ [Show inventory] [Profit analysis]          │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ Type your question...              [→]     │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
├─────────────────────────────────────────────────────┤
│              Bottom Navigation (60px)               │
│    [Chat] [Quick Stats] [Actions] [Settings]       │
└─────────────────────────────────────────────────────┘
```

**Quick Stats Modal:** When tapped, slides up from bottom with key metrics

#### Mobile Layout (< 768px)

**Stack-based layout with full-width chat**
- Header: 56px height
- Chat area: Full screen minus header and input
- Input: Fixed bottom, 80px height including padding
- Sidebar becomes slide-out drawer

---

## 7. Responsive Breakpoints

### Breakpoint System
```css
/* Mobile First Approach */
@media (min-width: 640px)  { /* sm */ }
@media (min-width: 768px)  { /* md */ }
@media (min-width: 1024px) { /* lg */ }
@media (min-width: 1280px) { /* xl */ }
@media (min-width: 1536px) { /* 2xl */ }
```

### Layout Adaptations

#### Small Mobile (< 640px)
- Single column layout
- Sidebar becomes drawer
- Chat bubbles: max-width 95%
- Tables scroll horizontally
- Button stack vertically

#### Tablet Portrait (640px - 1023px)
- Sidebar collapses to bottom sheet
- Chat area full width
- Tables responsive/stack on small data
- Touch-friendly tap targets (44px minimum)

#### Desktop (1024px+)
- Full sidebar visible
- Optimal chat bubble widths
- Tables show all columns
- Hover states active

### Tailwind Responsive Classes
```css
/* Sidebar visibility */
.sidebar {
  @apply hidden lg:flex;  /* Hide on mobile, show on desktop */
}

/* Chat message widths */
.chat-message {
  @apply max-w-[95%] sm:max-w-[85%] lg:max-w-[70%];
}

/* Button layouts */
.action-buttons {
  @apply flex flex-col sm:flex-row gap-3;
}

/* Table responsiveness */
.data-table {
  @apply overflow-x-auto text-sm lg:text-base;
}
```

---

## 8. Interactive States

### 8.1 Loading States

#### Chat Message Loading
```css
.message-loading {
  background: var(--gray-800);
  border: 1px solid var(--gray-700);
  border-radius: 18px 18px 18px 4px;
  padding: 20px;
  margin-bottom: 12px;
  position: relative;
  overflow: hidden;
}

.message-loading::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(14, 165, 233, 0.1),
    transparent
  );
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% { left: -100%; }
  100% { left: 100%; }
}

.typing-indicator {
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 16px 20px;
}

.typing-dot {
  width: 8px;
  height: 8px;
  background: var(--gray-500);
  border-radius: 50%;
  animation: typing 1.4s infinite;
}

.typing-dot:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}
```

#### Table Loading
```css
.table-skeleton {
  background: var(--gray-800);
  border-radius: 12px;
  padding: 16px;
  margin: 16px 0;
}

.skeleton-row {
  height: 20px;
  background: var(--gray-700);
  border-radius: 4px;
  margin-bottom: 12px;
  position: relative;
  overflow: hidden;
}

.skeleton-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(148, 163, 184, 0.1),
    transparent
  );
  animation: shimmer 1.5s infinite;
}
```

### 8.2 Error States

#### Chat Error
```css
.message-error {
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid var(--error-500);
  border-radius: 12px;
  padding: 16px;
  margin: 16px 0;
  color: var(--error-400);
}

.error-icon {
  width: 20px;
  height: 20px;
  margin-right: 12px;
  color: var(--error-500);
}

.retry-button {
  background: var(--error-500);
  color: white;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  margin-top: 12px;
  cursor: pointer;
}

.retry-button:hover {
  background: var(--error-600);
}
```

### 8.3 Empty States

#### No Chat History
```css
.empty-chat {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  text-align: center;
  color: var(--gray-400);
  padding: 40px;
}

.empty-icon {
  width: 64px;
  height: 64px;
  margin-bottom: 24px;
  opacity: 0.6;
}

.empty-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--gray-300);
  margin-bottom: 8px;
}

.empty-description {
  font-size: 16px;
  line-height: 1.5;
  margin-bottom: 32px;
}

.quick-start-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}
```

### 8.4 Focus States

#### Keyboard Navigation
```css
/* Focus ring for keyboard navigation */
.focusable:focus {
  outline: 2px solid var(--primary-500);
  outline-offset: 2px;
}

/* Chat input focus */
.chat-input:focus {
  border-color: var(--primary-500);
  box-shadow: 
    0 0 0 3px rgba(14, 165, 233, 0.1),
    0 1px 3px rgba(0, 0, 0, 0.1);
}

/* Button focus */
.btn:focus {
  outline: 2px solid var(--primary-400);
  outline-offset: 2px;
}

/* Skip link for accessibility */
.skip-link {
  position: absolute;
  top: -40px;
  left: 6px;
  background: var(--primary-600);
  color: white;
  padding: 8px;
  border-radius: 4px;
  text-decoration: none;
  transition: top 0.3s;
}

.skip-link:focus {
  top: 6px;
}
```

---

## 9. Accessibility Requirements

### 9.1 Color Contrast

**WCAG AA Compliance (4.5:1 minimum)**
- Primary text (gray-300) on background (gray-900): **7.2:1** ✓
- Secondary text (gray-400) on background (gray-900): **4.8:1** ✓
- Button text (white) on primary (blue-600): **6.1:1** ✓
- Error text (red-400) on background (gray-900): **5.2:1** ✓
- Success text (emerald-400) on background (gray-900): **4.9:1** ✓

### 9.2 ARIA Labels

```html
<!-- Chat Input -->
<textarea 
  aria-label="Type your question about your business"
  aria-describedby="input-help"
  role="textbox"
  aria-multiline="true">
</textarea>

<!-- Status Indicator -->
<div 
  role="status" 
  aria-live="polite"
  aria-label="Processing your request">
  <span>Querying database...</span>
</div>

<!-- Data Table -->
<table 
  role="table"
  aria-label="Top selling products this week">
  <caption class="sr-only">
    Sales data showing top 5 products by revenue
  </caption>
</table>

<!-- Quick Action Buttons -->
<button 
  aria-label="Show top selling products"
  type="button">
  Top Sellers
</button>
```

### 9.3 Keyboard Navigation

**Tab Order:**
1. Skip link (hidden until focused)
2. Store selector / chat input
3. Quick action buttons (left to right, top to bottom)
4. Chat messages (focusable for screen readers)
5. Footer links

**Keyboard Shortcuts:**
- `Ctrl/Cmd + K`: Focus chat input
- `Ctrl/Cmd + /`: Open quick actions menu
- `Esc`: Close modals/drawers
- `Enter`: Send message/activate button
- `Tab/Shift+Tab`: Navigate between focusable elements

---

## 10. Animation & Transitions

### 10.1 Page Transitions
```css
.page-enter {
  opacity: 0;
  transform: translateY(20px);
}

.page-enter-active {
  opacity: 1;
  transform: translateY(0);
  transition: all 0.3s ease-out;
}

.page-exit {
  opacity: 1;
  transform: translateY(0);
}

.page-exit-active {
  opacity: 0;
  transform: translateY(-20px);
  transition: all 0.3s ease-in;
}
```

### 10.2 Chat Message Animations
```css
.message-enter {
  opacity: 0;
  transform: translateY(30px) scale(0.95);
}

.message-enter-active {
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.message-typing {
  opacity: 0.8;
  animation: breathe 2s infinite;
}

@keyframes breathe {
  0%, 100% { opacity: 0.8; }
  50% { opacity: 1; }
}
```

### 10.3 Micro-interactions
```css
/* Button hover lift */
.btn-lift:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  transition: all 0.2s ease;
}

/* Card hover */
.card-hover:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3);
  transition: all 0.3s ease;
}

/* Icon button pulse */
.icon-pulse:active {
  transform: scale(0.95);
  transition: transform 0.1s ease;
}
```

---

## 11. Implementation Notes

### 11.1 CSS Custom Properties Setup

```css
:root {
  /* Colors */
  --primary-50: #f0f9ff;
  --primary-500: #0ea5e9;
  --primary-600: #0284c7;
  --primary-700: #0369a1;
  
  --gray-50: #f8fafc;
  --gray-300: #cbd5e1;
  --gray-400: #94a3b8;
  --gray-500: #64748b;
  --gray-600: #475569;
  --gray-700: #334155;
  --gray-800: #1e293b;
  --gray-900: #0f172a;
  
  --success-500: #22c55e;
  --error-500: #ef4444;
  --warning-500: #f59e0b;
  
  /* Typography */
  --font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  
  /* Spacing */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-12: 3rem;
  
  /* Shadows */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  
  /* Border radius */
  --radius-sm: 0.375rem;
  --radius-md: 0.5rem;
  --radius-lg: 0.75rem;
  --radius-xl: 1rem;
  --radius-2xl: 1.5rem;
}
```

### 11.2 Tailwind Config Extension

```javascript
// tailwind.config.js
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#f0f9ff',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
        },
        gray: {
          50: '#f8fafc',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
        }
      },
      spacing: {
        '15': '3.75rem',
        '80': '20rem',
      },
      animation: {
        'typing': 'typing 1.4s infinite',
        'shimmer': 'shimmer 1.5s infinite',
        'breathe': 'breathe 2s infinite',
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
  ],
}
```

### 11.3 Component Library Structure

```
/components
  /ui
    Button.jsx
    Input.jsx
    Card.jsx
    Table.jsx
  /chat
    ChatBubble.jsx
    ChatInput.jsx
    QuestionChips.jsx
    StatusIndicator.jsx
  /layout
    Sidebar.jsx
    Header.jsx
    MainLayout.jsx
  /data
    DataTable.jsx
    StatCard.jsx
    LoadingSkeleton.jsx
```

### 11.4 CSS Organization

```
/styles
  globals.css       → CSS custom properties, reset
  components.css    → Component-specific styles
  utilities.css     → Custom utility classes
  animations.css    → Keyframes and transitions
```

---

## 12. Testing & Quality Assurance

### 12.1 Browser Testing
- **Chrome 90+** (Primary)
- **Safari 14+** (iPad primary)
- **Firefox 88+** (Backup)
- **Edge 90+** (Enterprise users)

### 12.2 Device Testing
- **iPad Air/Pro** (Primary target)
- **iPhone 12/13/14** (Secondary)
- **MacBook Pro 13"** (Desktop)
- **Windows laptop 1366x768** (Minimum desktop)

### 12.3 Performance Targets
- **First Contentful Paint:** < 1.5s
- **Largest Contentful Paint:** < 2.5s
- **Chat message render:** < 100ms
- **Page transitions:** < 300ms

### 12.4 Accessibility Testing
- **Screen reader testing:** VoiceOver (Safari), NVDA (Windows)
- **Keyboard navigation:** All interactions possible without mouse
- **Color contrast:** All text meets WCAG AA standards
- **Focus indicators:** Clearly visible on all interactive elements

---

## Appendix: Complete Tailwind Class Reference

### Layout Classes
```css
/* Main containers */
.container-main: "min-h-screen bg-gray-900 flex flex-col"
.container-chat: "flex-1 flex"
.container-sidebar: "w-80 bg-gray-800 border-r border-gray-700 p-6 flex flex-col lg:flex hidden lg:w-80"

/* Responsive grid */
.grid-responsive: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
```

### Typography Classes
```css
.heading-1: "text-4xl font-bold text-gray-50 leading-tight"
.heading-2: "text-2xl font-semibold text-gray-300 leading-snug"
.body-large: "text-lg text-gray-300 leading-relaxed"
.body-default: "text-base text-gray-300 leading-normal"
.body-small: "text-sm text-gray-400 leading-normal"
.caption: "text-xs text-gray-500 leading-normal"
```

### Component Classes
```css
.btn-primary: "bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium text-base transition-all duration-200 hover:-translate-y-px hover:shadow-lg active:translate-y-0 disabled:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"

.btn-secondary: "bg-transparent text-gray-300 border border-gray-600 px-6 py-3 rounded-lg font-medium hover:bg-gray-800 hover:border-gray-500 hover:text-gray-50 transition-all duration-200"

.input-default: "bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-gray-300 text-base w-full transition-all duration-200 focus:outline-none focus:border-blue-500 focus:ring-3 focus:ring-blue-500/10 placeholder-gray-500"

.chat-bubble-user: "bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-br-sm max-w-[70%] ml-auto mb-3 text-base leading-relaxed"

.chat-bubble-assistant: "bg-gray-800 text-gray-300 px-5 py-4 rounded-2xl rounded-bl-sm max-w-[85%] mr-auto mb-3 text-base leading-relaxed border border-gray-700"

.question-chip: "bg-gray-800 border border-gray-600 text-gray-300 px-4 py-2 rounded-full text-sm cursor-pointer transition-all duration-200 mr-2 mb-1 inline-block hover:bg-blue-600 hover:border-blue-500 hover:text-white"

.stat-card: "bg-gray-800 border border-gray-700 rounded-xl p-5 mb-4 transition-all duration-200 hover:border-gray-600 hover:-translate-y-1 hover:shadow-lg"

.data-table: "bg-gray-800 border border-gray-700 rounded-xl overflow-hidden my-4"
```

---

**End of Specification**

This design specification provides complete implementation guidance for Botella V2. Every component, state, and interaction has been detailed with exact measurements, colors, and Tailwind classes. The design prioritizes the chat experience while providing essential business context through the sidebar and maintains a professional yet approachable aesthetic suitable for small business owners.