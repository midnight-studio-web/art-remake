// ============================================================================
//  ENGLISH — all site texts. Edit the text between the quotes.
//  Same structure as lang-ru.js and lang-uk.js.
// ============================================================================
export default {
  code: 'en',
  short: 'EN',
  name: 'English',
  htmlLang: 'en',

  ui: {
    nav: { gallery: 'Gallery', about: 'Manifesto', contacts: 'Contacts' },
    loader: 'Lighting up the halls…',
    hint: 'scroll down',
    more: 'Read more',
    less: 'Collapse',
    hall: 'HALL',
    roomsAria: 'Halls',
    langAria: 'Site language',
    backToGallery: 'Back to the gallery',
    footer: '© ART REMAKE · Private Digital Exhibition',
    errors: {
      webgl: 'Your browser or graphics card does not support WebGL. Please open the site in Chrome, Edge, Firefox or Safari.',
      textures: 'Could not load the paintings. Make sure the art, frames and textures folders sit next to the site.',
      scene: '3D scene error: ',
      generic: 'Something went wrong: ',
    },
  },

  gallery: {
    title: 'ART REMAKE — Private Digital Exhibition',
    description: 'Art Remake is a private digital exhibition: great masterpieces with irony and spice. A 3D gallery with vertical scroll.',
    hero: {
      tag: 'PRIVATE DIGITAL EXHIBITION',
      title: 'ON THE OTHER SIDE OF THE MUSEUM GLASS',
      text:
        'Art Remake is an ironic journey from reimagined classics to contemporary art. We strip away the pretension, add vibrancy, and blend eras so that familiar themes and new works captivate you at first glance. It’s best to see for yourself what exactly awaits inside.',
      cta: 'E N T E R',
    },
    outro: {
      title: 'The exhibition goes on',
      text: 'You have walked through all three halls. Read the manifesto — or write to the curators.',
      manifesto: 'Manifesto',
      contacts: 'Contacts',
      restart: 'Back to start ↑',
    },
    halls: [
      {
        kicker: 'ARCHED PASSAGE I',
        text:
          'You enter the “Epoch at the Crossroads” gallery — here, the old masters already have a sense of how it will all end. Take a look further in: inside, you’ll find scenes that couldn’t have existed in their time.',
      },
      {
        kicker: 'ARCHED PASSAGE II',
        text:
          'Welcome to the “Nerve of Time” gallery. Here, we examine the dramas and social realities of the 21st century through the profound interplay of light and shadow in classical art.',
      },
    ],
    rooms: [
      // --------------------------------------------------------------- HALL I
      {
        name: 'Classics You Didn`t Know About',
        title: {
          tag: 'A DIGITAL POSTMODERNISM PROJECT',
          h1: 'classics you didn`t know about',
          sub: 'We break the museum silence. We reimagine masterpieces from 1500 to the TikTok era.',
        },
        artworks: [
          {
            title: 'Beyond Geography and Frames: A Secret Night Out for Two Legends',
            hook:
              'Nearly 500 kilometers separate Paris and The Hague. But for a good night out, borders disappear.',
            description:
              'The greatest tragedy of timeless masterpieces is being trapped inside frames on separate walls. Once the gallery closes and the lights go out, we erase the distance between the canvases: with the slight smirk of a gracious host, the Mona Lisa reaches over with a bottle, while Vermeer’s muse raises her glass. No museum sterility — just two of classical art’s most iconic women in a single, living frame.',
          },
          {
            title: 'A 17th-Century Secret: What the Gaze from Vermeer’s Canvas Was Really Hiding',
            hook:
              'A classic portrait that got tired of being a museum mystery.',
            description:
              'At first glance, it checks every box of the Dutch Golden Age: warm light, porcelain, books, and that famous pearl — but one bold detail flips the mood of the entire frame. Instead of an untouchable icon, we get a lively, ironic gaze: a reminder that even the classics look great with a little freedom',
          },
          {
            title: 'Head in the Clouds, Strictly by the Dress Code: A Surrealist Workday',
            hook:
              'On the outside: sharp focus and a 9-to-5 rhythm. On the inside: weightlessness and a whole sky where your to-do list should be.',
            description:
              'This homage to 20th-century surrealism captures a feeling everyone knows without saying a word: you fit the mold, keep your composure, and get things done — yet somewhere inside, you’re still drifting in your own cloud. A subtle contrast between playing by the rules on the outside and holding onto an inner freedom no one can take away.',
          },
        ],
      },
      // -------------------------------------------------------------- HALL II
      {
        name: 'The Era at the Crossroads',
        title: { tag: 'HALL II', 
          h1: 'the era at the crossroads', 
          sub: 'Philosophers debate with algorithms, while musicians flip through the news. Classical painting deals with problems that are familiar to each and every one of us' },
        artworks: [
          {
            title: 'A Dialogue Across Generations: An Ancient Philosopher vs. Artificial Intelligence',
            hook:
              'Two raised index fingers, two open books, and two thousand years between them — a debate where emotion collides with pure logic.',
            description:
              'In Raphael’s fresco, Plato and Aristotle debated how the world works — here, the stakes are even higher. Seated at the same table in classical togas are a passionate thinker from the past and a precision-engineered artificial intelligence from the future: one relies on lived experience, doubt, and human drama; the other on strict code and calculation. Who gets the final word in the search for truth — the one who feels, or the one who computes?',
          },
          {
            title: 'Morning Espresso for the Muses: When the News Matters More Than Eternity',
            hook:
              'A cup of fresh espresso, a glass of water, and the latest newspapers — through the ages. Even the immortal muses need a morning free from the hustle and bustle of the museum.',
            description:
              'While the gallery sleeps and the statues maintain their eternal silence, the stone heroine begins a cozy moment of respite, turning the pages of a newspaper filled with classic stories. The rich terracotta background, the cool stone, and the morning coffee ritual come together to create a warm irony: even eternity knows how to simply take a breather.',
          },
          {
            title: 'Lavender Bubble Tea in the Style of Vermeer: A 17th-Century Coffeehouse',
            hook:
              'The same soft light streaming in from the window, the same quiet of the old kitchen — but now I’m holding a shaker and a small glass of lavender bubble tea.',
            description:
              'We usually expect old canvases to be viewed from a strict, museum-like distance, but here, one unexpected detail changes everything. Instead of plain milk — tapioca, a shaker, and lavender bubble tea — while the protagonist herself maintains her composure and dignity. The deep lighting and contemporary aesthetic work in harmony: even a street-style drink takes on the gravitas of a classic in this space.',
          },
        ],
      },
      // ------------------------------------------------------------- HALL III
      {
        name: 'The Nerve of Time',
        title: { tag: 'HALL III', 
          h1: 'the nerve of time', 
          sub: 'A quiet testament to what defines this age.' },
        artworks: [
          {
            title: 'Loneliness in the Crowd of Digital Noise',
            hook:
              'The deepest loneliness of the 21st century does not arise in empty rooms, but in the heart of a metropolis — among thousands of people trapped behind the screens of their own smartphones.',
            description:
              'The painting illustrates how easy it is to lose touch with the living world when our attention is fixed on a screen, and how little it takes to regain our presence in the moment: just look up.',
          },
          {
            title: 'A love for what can be counted',
            hook:
              'What happens to a feeling when it is measured primarily by bank account balances and indicators of success?',
            description:
              'This deeply emotional work conveys the tragedy of replacing genuine feelings with material ones. Behind this cold, material facade lies no unique character or personal story — only wealth, status, and the illusion of security, which is so easily mistaken for genuine intimacy.',
          },
          {
            title: 'The Illusion of Freedom',
            hook:
              'It`s easy to think of yourself as free until you realize that you`re just mimicking someone else`s movements',
            description:
              'There’s always no shortage of loud prompts all around us: what’s trendy, who to hate, what to believe in, and where to look right now. When you’re caught up in the flow, it’s easy to confuse someone else’s momentum with your own character and mistake a comfortable cage for your personal space. This work forces you to slow down and test your resilience: do you choose where to go, or do you just go where the current conveniently pulls you?',
          },
        ],
      },
    ],
  },

  about: {
    title: 'About — ART REMAKE',
    description: 'We don’t restore the past. We reboot it. A story of how respect for the great masters turned into an aesthetic rebellion.',
    tag: 'ABOUT US',
    h1: 'WE DON’T RESTORE THE PAST. WE REBOOT IT.',
    sub: 'A story of how respect for the great masters turned into an aesthetic rebellion.',
    whyTitle: 'WHY DO WE DO THIS?',
    quote:
      '“Classical art was locked in sterile museum halls under three layers of glass. It was forbidden to breathe, to joke, to respond to the present. Our project was born from a simple thought: if Leonardo da Vinci or Vermeer lived today, they would not paint boring portraits. They would shoot viral videos, collaborate with street brands and create trends. We merely give their masterpieces a second chance to burst into the 21st century.”',
    spotAlt: 'Classical painting in a gilded frame under a museum spotlight',
    teamTag: 'CURATORS OF CHAOS',
    teamTitle: 'WHO IS BEHIND THIS',
    portraitAlt: 'Alexandra — a portrait in the style of Renaissance oil painting',
    member: 'Alexandra',
    role: 'Chief Ideologist / Digital Restorer',
    favLabel: 'Favourite work',
    favTitle: '“The Girl with a Pearl Chews Bubble Gum”',
    favAlt: 'The Girl with a Pearl chewing bubble gum',
    ctaGallery: 'Back to the gallery',
    ctaContacts: 'Write to the curators',
  },

  contacts: {
    title: 'Contacts — ART REMAKE',
    description: 'In touch with the curators. We reply faster than oil paint dries.',
    tag: 'CONTACTS',
    h1: 'IN TOUCH WITH THE CURATORS',
    sub: 'We reply faster than oil paint dries.',
    ch1Title: 'Quick questions',
    ch1Text: 'The care desk, helping you find your way around the gallery.',
    ch2Title: 'For artists and authors',
    ch2Text: 'Send us your portfolios. We are always looking for new talents to collaborate with.',
    ch3Title: 'B2B & Partnerships',
    formTitle: 'LEAVE A MESSAGE IN THE GALLERY',
    name: 'Name',
    namePh: 'How should we address you',
    email: 'Email',
    topic: 'Subject',
    topics: ['A question about the project', 'I want to collaborate', 'B2B', 'Just to say respect'],
    message: 'Message',
    messagePh: 'Tell us what is on your mind…',
    submit: '[ SEND YOUR MESSAGE ]',
    status: {
      invalid: 'Please fill in your name, a valid email and a message.',
      mailto: 'Opening your mail app… If nothing happens, write to us at {mail}',
      sending: 'Sending your message…',
      ok: 'Message sent! We will reply faster than the paint dries.',
      fail: 'Could not send. Write to us directly: {mail}',
    },
    heroAlt: '',
  },
};
