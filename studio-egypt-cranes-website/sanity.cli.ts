import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || '3l3n1035',
    dataset: process.env.SANITY_STUDIO_DATASET || 'production',
  },
  autoUpdates: true,
})
