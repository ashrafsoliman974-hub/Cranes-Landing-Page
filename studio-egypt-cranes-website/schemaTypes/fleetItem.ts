import {defineField, defineType} from 'sanity'

export const fleetItemType = defineType({
  name: 'fleetItem',
  title: 'Fleet Item',
  type: 'document',
  fields: [
    defineField({
      name: 'slug',
      title: 'Document ID / Slug',
      type: 'slug',
      description: 'Maps to the Firestore document ID (alphanumeric, dashes, underscores).',
      options: {
        source: (doc) => `${String(doc.brand || '')}-${String(doc.model || '')}`.trim(),
        maxLength: 128,
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      options: {
        list: [
          {title: 'Crawler Cranes', value: 'crawler'},
          {title: 'All-Terrain Cranes', value: 'all-terrain'},
          {title: 'Lattice Boom Cranes', value: 'lattice-boom'},
          {title: 'Truck-Mounted Cranes', value: 'truck-mounted'},
          {title: 'Rough-Terrain Cranes', value: 'rough-terrain'},
        ],
      },
      initialValue: 'crawler',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'brand',
      title: 'Manufacturer / Brand',
      type: 'string',
      validation: (rule) => rule.required().max(80),
    }),
    defineField({
      name: 'model',
      title: 'Model',
      type: 'string',
      validation: (rule) => rule.required().max(120),
    }),
    defineField({
      name: 'capacity',
      title: 'Max Lifting Capacity',
      type: 'string',
      description: 'Example: 350 Ton',
      validation: (rule) => rule.required().max(40),
    }),
    defineField({
      name: 'availability',
      title: 'Availability Status',
      type: 'string',
      options: {
        list: [
          {title: 'Available', value: 'available'},
          {title: 'On Project', value: 'on-project'},
          {title: 'Maintenance', value: 'maintenance'},
        ],
      },
      initialValue: 'available',
    }),
    defineField({
      name: 'imageUrl',
      title: 'Image URL (Direct)',
      type: 'url',
      validation: (rule) =>
        rule.uri({scheme: ['http', 'https'], allowRelative: true}),
    }),
    defineField({
      name: 'mainImage',
      title: 'Main Image (Sanity Asset)',
      type: 'image',
      options: {hotspot: true},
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
      brand: 'brand',
      model: 'model',
      capacity: 'capacity',
      category: 'category',
      media: 'mainImage',
    },
    prepare({brand, model, capacity, category, media}) {
      return {
        title: `${brand || ''} ${model || ''}`.trim() || 'Untitled Crane',
        subtitle: [capacity, category].filter(Boolean).join(' · '),
        media,
      }
    },
  },
})
