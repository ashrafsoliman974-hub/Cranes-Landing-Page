import {defineField, defineType} from 'sanity'

export const projectType = defineType({
  name: 'project',
  title: 'Project',
  type: 'document',
  fields: [
    defineField({
      name: 'slug',
      title: 'Document ID / Slug',
      type: 'slug',
      description: 'Maps to the Firestore document ID (alphanumeric, dashes, underscores).',
      options: {
        source: (doc) => {
          const nameObj = doc.name as {en?: string; ar?: string} | undefined
          return nameObj?.en || nameObj?.ar || ''
        },
        maxLength: 128,
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'sector',
      title: 'Sector ID',
      type: 'string',
      description: 'Example: energy, oil-gas, infrastructure, maritime, industrial',
      initialValue: 'energy',
      validation: (rule) => rule.required().max(80),
    }),
    defineField({
      name: 'name',
      title: 'Project Name',
      type: 'trilingualString',
      validation: (rule) =>
        rule.custom((value) => {
          const v = value as {ar?: string; en?: string; zh?: string} | undefined
          if (!v?.ar && !v?.en && !v?.zh) {
            return 'Provide the project name in at least one language.'
          }
          return true
        }),
    }),
    defineField({
      name: 'summary',
      title: 'Project Summary',
      type: 'trilingualText',
    }),
    defineField({
      name: 'location',
      title: 'Location',
      type: 'trilingualString',
    }),
    defineField({
      name: 'coordinates',
      title: 'Map Coordinates',
      type: 'object',
      fields: [
        defineField({
          name: 'lat',
          title: 'Latitude',
          type: 'number',
          initialValue: 30.0444,
          validation: (rule) => rule.min(-90).max(90),
        }),
        defineField({
          name: 'lng',
          title: 'Longitude',
          type: 'number',
          initialValue: 31.2357,
          validation: (rule) => rule.min(-180).max(180),
        }),
      ],
    }),
    defineField({
      name: 'imageUrl',
      title: 'Cover Image URL (Direct)',
      type: 'url',
      validation: (rule) =>
        rule.uri({scheme: ['http', 'https'], allowRelative: true}),
    }),
    defineField({
      name: 'mainImage',
      title: 'Cover Image (Sanity Asset)',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'galleryUrls',
      title: 'Gallery Image URLs',
      type: 'array',
      of: [
        {
          type: 'url',
          validation: (rule) =>
            rule.uri({scheme: ['http', 'https'], allowRelative: true}),
        },
      ],
      validation: (rule) => rule.max(12),
    }),
    defineField({
      name: 'detailsPending',
      title: 'Details Pending',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'order',
      title: 'Display Order',
      type: 'number',
      initialValue: 1,
      validation: (rule) => rule.min(1).max(9999),
    }),
  ],
  preview: {
    select: {
      titleEn: 'name.en',
      titleAr: 'name.ar',
      sector: 'sector',
      media: 'mainImage',
    },
    prepare({titleEn, titleAr, sector, media}) {
      return {
        title: titleEn || titleAr || 'Untitled Project',
        subtitle: sector || '',
        media,
      }
    },
  },
})
