export type ThemeType = {
  primaryColor: string;
  secondaryColor: string;
  storyMinWidth: string;
  storyMaxWidth: string;
};

export type VideStory = {
  _id: string;
  _createdAt: string;
  title: string | null;
  slug: string | null;
  previewVideo: {
    asset: {
      playbackId: string | null;
      assetId: string | null;
      filename: string | null;
    } | null;
  } | null;
  video: {
    asset: {
      playbackId: string | null;
      assetId: string | null;
      filename: string | null;
    } | null;
  } | null;
  linkButton?: {
    text?: string;
    url?: string;
    newTab?: boolean;
    color?: 'primary' | 'secondary';
    position?: 'top' | 'bottom' | 'center';
  } | null;
};

export type VideoStories = VideStory[];

export type StoryProps = {
  sliceLimit?: number;
  defaultPathname: string;
  initialStories: VideoStories;
  theme?: Partial<ThemeType>;
  mode: 'auto' | 'manual';
  getStories?: ({
    from,
    to,
    slug,
  }: {
    from?: number;
    to?: number;
    slug?: string;
  }) => Promise<VideoStories>;
};
