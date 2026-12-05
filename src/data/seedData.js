export const PLATFORMS = {
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    color: '#0a66c2',
    charLimit: 3000,
    recommendedTime: '09:00'
  },
  x: {
    id: 'x',
    label: 'X (Twitter)',
    color: '#0f172a',
    charLimit: 280,
    recommendedTime: '12:30'
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    color: '#e1306c',
    charLimit: 2200,
    recommendedTime: '18:00'
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    color: '#1877f2',
    charLimit: 63206,
    recommendedTime: '14:00'
  }
};

export const TONES = [
  'Professional',
  'Conversational',
  'Bold & Punchy',
  'Educational',
  'Witty'
];

function relativeDateISO(dayOffset, timeStr) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T${timeStr}`;
}

export const INITIAL_POSTS = [
  {
    id: 'post-101',
    title: 'Product Launch Teaser',
    platform: 'linkedin',
    status: 'scheduled',
    scheduledAt: relativeDateISO(1, '09:30'),
    content:
      'Excited to share how AI-assisted workflows are cutting weekly content planning time in half. Here are three practical habits our team adopted to keep brand voice consistent across every channel.\n\n#MarketingAutomation #AIWorkflows #ContentStrategy',
    hashtags: ['#MarketingAutomation', '#AIWorkflows', '#ContentStrategy'],
    aiGenerated: true
  },
  {
    id: 'post-102',
    title: 'Quick Tip Thread Opener',
    platform: 'x',
    status: 'scheduled',
    scheduledAt: relativeDateISO(2, '13:00'),
    content:
      'Stop writing the same update four times. Draft one core insight, adapt tone per channel, and batch-schedule your week in 20 minutes. #CreatorEconomy #Productivity',
    hashtags: ['#CreatorEconomy', '#Productivity'],
    aiGenerated: true
  },
  {
    id: 'post-103',
    title: 'Behind the Scenes Carousel',
    platform: 'instagram',
    status: 'scheduled',
    scheduledAt: relativeDateISO(3, '18:15'),
    content:
      'A look inside our visual publishing calendar! Swipe through to see how we color-code campaigns, balance educational posts with community stories, and keep the queue running smoothly.\n\nSave this post for your next content sprint. #SocialMediaTips #ContentCalendar',
    hashtags: ['#SocialMediaTips', '#ContentCalendar'],
    aiGenerated: false
  },
  {
    id: 'post-104',
    title: 'Community Poll Announcement',
    platform: 'facebook',
    status: 'draft',
    scheduledAt: relativeDateISO(5, '14:00'),
    content:
      'We are planning next month’s live Q&A session. Which topic would help your team most: AI copywriting prompts, analytics reporting, or multi-platform scheduling? Drop your vote below!',
    hashtags: ['#Community', '#DigitalMarketing'],
    aiGenerated: true
  },
  {
    id: 'post-105',
    title: 'Weekly Industry Roundup',
    platform: 'linkedin',
    status: 'published',
    scheduledAt: relativeDateISO(-2, '10:00'),
    content:
      'This week in social media automation: shorter video hooks, smarter optimal-time queues, and tighter human-in-the-loop review workflows. What trend stood out to you most?\n\n#SocialMediaMarketing #TechTrends',
    hashtags: ['#SocialMediaMarketing', '#TechTrends'],
    aiGenerated: true
  },
  {
    id: 'post-106',
    title: 'Weekend Feature Spotlight',
    platform: 'x',
    status: 'published',
    scheduledAt: relativeDateISO(-1, '16:30'),
    content:
      'New in our workflow: drag-and-drop calendar rescheduling so last-minute campaign shifts take two seconds instead of twenty. #WebDev #SaaS',
    hashtags: ['#WebDev', '#SaaS'],
    aiGenerated: false
  }
];

export const INITIAL_AUTOMATION_RULES = [
  {
    id: 'rule-1',
    name: 'Smart Best-Time Slot Picker',
    description:
      'Automatically suggests peak engagement windows per platform when scheduling new AI-generated copy.',
    trigger: 'On new post schedule',
    action: 'Assign platform peak hour',
    enabled: true,
    runs: 42
  },
  {
    id: 'rule-2',
    name: 'Auto-Hashtag Enrichment',
    description:
      'Appends 3–5 topic-relevant hashtags formatted to each network’s best practices before queueing.',
    trigger: 'On AI copy generation',
    action: 'Append curated hashtags',
    enabled: true,
    runs: 31
  },
  {
    id: 'rule-3',
    name: 'Evergreen Queue Recycler',
    description:
      'Re-queues high-performing published posts into open calendar slots after 30 days with refreshed hooks.',
    trigger: 'Weekly on Monday 08:00',
    action: 'Clone & refresh top post',
    enabled: false,
    runs: 12
  },
  {
    id: 'rule-4',
    name: 'Cross-Platform Repurposing',
    description:
      'Generates a condensed X (Twitter) summary whenever a long-form LinkedIn post is marked Scheduled.',
    trigger: 'LinkedIn post scheduled',
    action: 'Create X draft in queue',
    enabled: true,
    runs: 19
  }
];
