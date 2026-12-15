/**
 * Default website copy. Admins can edit all of this in Admin → Website content;
 * edits are stored in the site_content table and override these defaults.
 */
export type HomeContent = {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  howTitle: string;
  howText: string;
  benefits: { title: string; text: string }[];
  finalTitle: string;
  finalText: string;
};
export type Service = { slug: string; title: string; summary: string; description: string; deliverables: string[] };
export type Faq = { question: string; answer: string };
export type PricingContent = { intro: string; adSpendNote: string; disclaimer: string };
export type AboutContent = { mission: string; approach: string; values: { title: string; text: string }[] };

export type SiteContent = {
  home: HomeContent;
  services: Service[];
  faqs: Faq[];
  pricing: PricingContent;
  about: AboutContent;
};

export const CONTENT_DEFAULTS: SiteContent = {
  home: {
    heroEyebrow: "Music promotion for independent artists",
    heroTitle: "Your Music Deserves to Be Discovered.",
    heroSubtitle:
      "Professional music promotion for independent artists. Reach real listeners, build your audience and grow your music career.",
    ctaPrimary: "Start your campaign",
    ctaSecondary: "Explore our services",
    howTitle: "Real promotion. Real listeners. No shortcuts.",
    howText:
      "We run targeted advertising and discovery campaigns that put your release in front of people who are likely to enjoy it. Every listener you gain chose to press play. We never use bots, never buy streams and never pay for placements.",
    benefits: [
      { title: "Transparent costs", text: "Our service fee and your advertising budget are always shown separately. You see what every euro is spent on." },
      { title: "Verified reporting", text: "Reports show numbers from ad platforms and authorised integrations, each labelled with its source. Nothing is estimated or invented." },
      { title: "Platform-safe", text: "No bots, no artificial streams, no paid placements. Your Spotify profile stays safe and your growth is real." },
      { title: "A plan, not a gamble", text: "Every campaign starts with a review of your music, audience and goals, so the budget goes where it can matter." },
      { title: "One dashboard", text: "Follow status, timeline, updates and reports for every release in a single place." },
      { title: "Built for independents", text: "Packages sized for self-releasing artists, producers and small labels, without long contracts." },
    ],
    finalTitle: "Ready to put your next release in front of the right people?",
    finalText: "Create a free account, pick a package and submit your track. We review every campaign before it starts.",
  },
  services: [
    {
      slug: "social-media-advertising",
      title: "Social media advertising",
      summary: "Targeted ads on Instagram, Facebook and TikTok that lead listeners to your music.",
      description:
        "We plan, build and run paid campaigns on the social platforms where your audience spends time. Ads are targeted by interests, similar artists, age and location, and link directly to your track.",
      deliverables: [
        "Audience research and targeting plan",
        "Ad setup in your own or our managed ad account",
        "Ad copy and creative recommendations",
        "Budget pacing and weekly optimisation",
        "Results from the ad platform in your dashboard",
      ],
    },
    {
      slug: "music-discovery",
      title: "Music discovery campaigns",
      summary: "Campaigns designed to get your track saved, followed and shared by new listeners.",
      description:
        "Discovery campaigns focus on reaching listeners who don't know you yet, using short-form video, smart links and retargeting so people who engaged once are reminded to listen again.",
      deliverables: [
        "Smart-link and landing setup for your release",
        "Short-form video ad concepts",
        "Retargeting of engaged listeners",
        "Campaign monitoring and adjustments",
      ],
    },
    {
      slug: "playlist-outreach",
      title: "Playlist outreach",
      summary: "Professional pitching to independent curators and editorial teams. Curators decide freely.",
      description:
        "We prepare your pitch and present your track to relevant independent curators, and help you pitch to Spotify's editorial team through Spotify for Artists. We never pay curators and never guarantee placements: every curator makes an independent decision.",
      deliverables: [
        "Curator research matched to your genre and sound",
        "Pitch text and release one-sheet",
        "Guidance for your Spotify for Artists editorial pitch",
        "Overview of curators contacted and responses received",
      ],
    },
    {
      slug: "artist-branding",
      title: "Artist branding",
      summary: "A clear, consistent identity across your profiles and release artwork.",
      description:
        "We review how you present yourself across Spotify, Instagram and TikTok and give concrete recommendations so new listeners understand who you are within seconds.",
      deliverables: [
        "Profile review (Spotify, Instagram, TikTok)",
        "Bio and positioning recommendations",
        "Visual consistency checklist for artwork and content",
      ],
    },
    {
      slug: "release-campaigns",
      title: "Release campaigns",
      summary: "A planned rollout for your next single or EP, from pre-save to post-release.",
      description:
        "We plan the weeks around your release: pre-save, release-week push and follow-up, combining ads, content and outreach into one timeline.",
      deliverables: [
        "Release timeline and content calendar",
        "Pre-save and release-week ad plan",
        "Coordination of outreach and advertising",
        "Post-release performance report",
      ],
    },
  ],
  faqs: [
    { question: "Do you guarantee streams or playlist placements?", answer: "No. Nobody can honestly guarantee streams or placements. We guarantee the work: a planned campaign, professional execution and transparent reporting. Playlist curators always decide independently, and we never pay them for placements." },
    { question: "Is advertising spend included in the package price?", answer: "Not unless a package says so explicitly. The package price is our service fee. Your advertising budget is agreed separately before the campaign starts and is reported transparently." },
    { question: "Is this safe for my Spotify account?", answer: "Yes. We only use legitimate advertising and outreach. We never use bots, click farms or artificial streams, which violate Spotify's rules and can get music removed." },
    { question: "What results will I see in my dashboard?", answer: "Advertising metrics such as impressions, clicks, click-through rate and spend, taken from the ad platforms. Spotify statistics are only shown when they come from a verified source. When data isn't available, the dashboard says so instead of guessing." },
    { question: "How long does a campaign run?", answer: "Most campaigns run around four weeks. Your campaign manager confirms the exact start and end dates after reviewing your submission." },
    { question: "What happens after I submit a campaign?", answer: "We review your track and goals, usually within two working days. If it's a good fit we approve it and plan the start date. If not, we explain why and refund your payment." },
  ],
  pricing: {
    intro: "Three packages to start with. Every campaign begins with a review, and you always know what you're paying for.",
    adSpendNote: "Package prices are our service fee. Advertising spend (the budget paid to platforms like Meta or TikTok) is separate unless a package explicitly includes it, and is agreed with you before any money is spent.",
    disclaimer: "We do not promise a specific number of streams, listeners, followers or playlist placements. Results depend on your music, audience and budget.",
  },
  about: {
    mission: "TrackBoost exists to help independent artists reach listeners who will genuinely love their music, using honest, transparent marketing instead of shortcuts.",
    approach: "We combine the craft of a music marketing agency with the clarity of good software. Each campaign is planned by people, executed on real advertising platforms and reported with verified numbers. You always see what we do, what it costs and what it achieved.",
    values: [
      { title: "Honesty over hype", text: "We don't promise numbers we can't control, and we never fake them." },
      { title: "Artists first", text: "Your music, your audience, your career. We give advice you can keep using after the campaign." },
      { title: "Transparency", text: "Fees, ad spend and results are always visible and clearly separated." },
      { title: "Respect for the ecosystem", text: "Curators stay independent, platforms' rules are followed and listeners are real." },
    ],
  },
};
