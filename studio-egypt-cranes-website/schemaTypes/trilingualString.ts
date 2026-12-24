import {defineField, defineType} from 'sanity'

export const trilingualStringType = defineType({
  name: 'trilingualString',
  title: 'Trilingual String',
  type: 'object',
  fields: [
    defineField({name: 'ar', title: 'Arabic (AR)', type: 'string'}),
    defineField({name: 'en', title: 'English (EN)', type: 'string'}),
    defineField({name: 'zh', title: 'Chinese (ZH)', type: 'string'}),
  ],
})
