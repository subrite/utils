import { ThemeType } from './types';

export default function Theme({ storyTheme }: { storyTheme: ThemeType }) {
  return (
    <style>
      {`

         :root {
          --sl-primary-color: ${storyTheme.primaryColor};
          --sl-secondary-color: ${storyTheme.secondaryColor};
          --sl-story-min-width: ${storyTheme.storyMinWidth};
          --sl-story-max-width: ${storyTheme.storyMaxWidth};
         }
        `}
    </style>
  );
}
