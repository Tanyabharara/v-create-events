---
name: Utsav Premium
colors:
  surface: '#fbf9f1'
  surface-dim: '#dcdad2'
  surface-bright: '#fbf9f1'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f4ec'
  surface-container: '#f0eee6'
  surface-container-high: '#eae8e0'
  surface-container-highest: '#e4e3db'
  on-surface: '#1b1c17'
  on-surface-variant: '#5b3f43'
  inverse-surface: '#30312c'
  inverse-on-surface: '#f3f1e9'
  outline: '#8f6f73'
  outline-variant: '#e4bdc2'
  surface-tint: '#bc004b'
  primary: '#b80049'
  on-primary: '#ffffff'
  primary-container: '#e2165f'
  on-primary-container: '#fffbff'
  inverse-primary: '#ffb2be'
  secondary: '#8b5000'
  on-secondary: '#ffffff'
  secondary-container: '#ff9800'
  on-secondary-container: '#653900'
  tertiary: '#735c00'
  on-tertiary: '#ffffff'
  tertiary-container: '#cca830'
  on-tertiary-container: '#4f3e00'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffd9de'
  primary-fixed-dim: '#ffb2be'
  on-primary-fixed: '#400014'
  on-primary-fixed-variant: '#900038'
  secondary-fixed: '#ffdcbe'
  secondary-fixed-dim: '#ffb870'
  on-secondary-fixed: '#2c1600'
  on-secondary-fixed-variant: '#693c00'
  tertiary-fixed: '#ffe088'
  tertiary-fixed-dim: '#e9c349'
  on-tertiary-fixed: '#241a00'
  on-tertiary-fixed-variant: '#574500'
  background: '#fbf9f1'
  on-background: '#1b1c17'
  surface-variant: '#e4e3db'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 56px
    fontWeight: '700'
    lineHeight: 64px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Playfair Display
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
  headline-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  caption:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 64px
  stack-sm: 12px
  stack-md: 24px
  stack-lg: 48px
---

## Brand & Style

The brand personality is **celebratory, professional, and culturally rich**. This design system is crafted to evoke the joy and opulence of a high-end Indian wedding while maintaining the streamlined efficiency of a professional event management service. 

The aesthetic blends **Modern Minimalism** with **Tactile Luxury**. We use generous whitespace and clean layouts to ensure the logistics of wedding planning feel manageable, while layering in rich textures, gold accents, and floral-inspired motifs to honor tradition. The emotional response should be one of "Inspired Confidence"—capturing the magic of a dream wedding with the reliability of expert execution.

## Colors

The palette is a curated balance of traditional festive hues and clean editorial backdrops.

- **Primary (Rich Magenta):** #E91E63. Used for key actions, brand highlights, and moments of high energy. It represents the vibrance of the celebration.
- **Secondary (Deep Marigold):** #FF9800. Used for secondary accents and seasonal highlights, evoking warmth and auspiciousness.
- **Tertiary (Royal Gold):** #D4AF37. Used sparingly for borders, iconography, and decorative flourishes to signify luxury and premium service.
- **Neutral (Warm Cream):** #FFFDF5. The primary background color. It provides a softer, more sophisticated alternative to pure white, feeling like high-quality wedding stationery.
- **Deep Charcoal:** #2D2926. Used for body text to ensure high legibility against the cream background.

## Typography

This design system utilizes a high-contrast typographic pairing to bridge the gap between heritage and modernity.

- **Headlines (Playfair Display):** A sophisticated serif that mirrors the elegance of traditional wedding invitations. Use `display-lg` for hero sections and `headline-lg` for major page sections. Use "Optical Sizing" where available to maintain hair-line details on large displays.
- **Body & Interface (Plus Jakarta Sans):** A modern, friendly sans-serif with excellent legibility. It handles the functional aspects of the UI—forms, itineraries, and descriptions—ensuring they feel approachable and clear.
- **Styling Note:** For specific decorative moments, headlines may use `italic` styles to emphasize a sense of romance and movement.

## Layout & Spacing

The layout follows a **Fluid Grid** model with generous margins to create an editorial, high-end feel.

- **Desktop:** 12-column grid with 64px side margins. Content should be centered with a max-width of 1280px to prevent excessive line lengths on ultra-wide monitors.
- **Mobile:** 4-column grid with 16px margins. 
- **Rhythm:** Use a base-8 spacing system. Vertical spacing between sections (stacks) should be aggressive (`stack-lg`) to allow the high-quality photography and typography to breathe.
- **Floral Framing:** Elements can occasionally break the grid with organic, floral-inspired overlays or decorative corner accents to soften the structural rigidity.

## Elevation & Depth

To maintain a premium feel, the design system avoids heavy shadows in favor of **Tonal Layers** and **Ambient Glows**.

- **Surface Levels:** 
  - Level 0: Main Background (Cream #FFFDF5).
  - Level 1: Raised Cards (White #FFFFFF) with a very soft, high-diffusion shadow (`y: 4px, blur: 20px, opacity: 0.04, color: #2D2926`).
- **Interactive Depth:** Buttons and active cards use a slightly tighter shadow to appear "pressed" or "hovered."
- **Gold Accents:** Depth is also conveyed through 1px gold (#D4AF37) outlines on featured elements (like the primary "Book a Consultation" card), giving them a physical, inlaid appearance.
- **Glassmorphism:** Use subtle backdrop blurs (10px) on navigation bars and overlays to maintain a sense of space and continuity.

## Shapes

The shape language is **Soft and Sophisticated**. 

- **Corners:** We use a base radius of 8px (`roundedness: 2`) for standard UI components like input fields and small cards. 
- **Large Components:** Featured images and large container blocks should use `rounded-xl` (24px) to create a gentle, welcoming aesthetic.
- **Decorative:** Interactive "pills" for category tags use a fully rounded radius. 
- **Floral Geometry:** Where possible, incorporate subtle "Lotus" or "Mandala" geometric motifs in the background or as icon containers to reinforce the cultural narrative.

## Components

- **Buttons:** Primary buttons are Magenta (#E91E63) with white text, featuring a subtle gold hover state. Secondary buttons use a gold border with Magenta text. All buttons have a slightly increased vertical padding (14px) for a more luxurious "heft."
- **Cards:** Cards for "Venues" or "Services" use Level 1 Elevation. The card header should always lead with a high-quality image using a 4:5 aspect ratio (tall), which feels more like a portrait or a fashion editorial.
- **Input Fields:** Use a "floating label" style with a 1px border. When focused, the border changes to Gold (#D4AF37) rather than the standard blue.
- **Chips/Tags:** Used for "Event Types" (e.g., Mehendi, Sangeet). These use a light tint of Marigold with Deep Charcoal text.
- **Progress Indicators:** For the wedding planning timeline, use a custom "String of Lights" or "Marigold Petal" inspired step-tracker.
- **Navigation:** The top navigation should be minimal, using `label-md` typography for links, with a gold underline appearing on hover.