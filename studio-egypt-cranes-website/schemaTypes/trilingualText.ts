import {defineField, defineType} from 'sanity'

export const trilingualTextType = defineType({
  name: 'trilingualText',
  title: 'Trilingual Text',
  type: 'object',
  fields: [
    defineField({name: 'ar', title: 'Arabic (AR)', type: 'text', rows: 3}),
    defineField({name: 'en', title: 'English (EN)', type: 'text', rows: 3}),
    defineField({name: 'zh', title: 'Chinese (ZH)', type: 'text', rows: 3}),
  ],
})
