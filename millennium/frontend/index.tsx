import { definePlugin, Field } from 'millennium';

export default definePlugin(() => ({
  title: 'DualSense Info',
  icon: <></>,
  content: <Field label="Data from PCGamingWiki. Shown on Steam store pages." />,
}));
