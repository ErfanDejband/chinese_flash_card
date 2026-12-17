import { describe, expect, it } from 'vitest'
import { checkPinyin } from '@/domain/pinyin/suggest'
import { LEARN_LANGS } from '@/domain/languages'
import { PLAN_TASK, planTask } from '@/pictures/plan'
import { OBJECT_FIND_TASK, OBJECT_NAME_TASK, objectFindTask, objectNameTask } from '@/vision/tasks'
import { JA_READING, READING_TASK, TAIWAN_READING, VOCAB_TASK, readingTask, vocabTask, type JsonTask } from './prompt'

describe('tasks per learning language', () => {
  it('give Chinese the prompts the app always used, unchanged', () => {
    expect(vocabTask('zh-Hant')).toBe(VOCAB_TASK)
    expect(readingTask('zh-Hant')).toBe(READING_TASK)
    expect(objectNameTask('zh-Hant')).toBe(OBJECT_NAME_TASK)
    expect(objectFindTask('zh-Hant')).toBe(OBJECT_FIND_TASK)
    expect(planTask('zh-Hant')).toBe(PLAN_TASK)
  })

  it('have a task for every language', () => {
    for (const lang of LEARN_LANGS) for (const make of [vocabTask, readingTask, objectNameTask, objectFindTask, planTask]) expect(make(lang)?.system).toBeTruthy()
  })
})

describe('Taiwan readings', () => {
  it.each([VOCAB_TASK, READING_TASK, OBJECT_NAME_TASK, OBJECT_FIND_TASK].map((t) => [t.id, t]))('%s asks for them', (_, task) => {
    expect(task.system).toContain(TAIWAN_READING)
  })

  it('still puts a printed reading first', () => {
    expect(VOCAB_TASK.system).toContain(`If no pinyin is printed, give ${TAIWAN_READING}`)
    expect(READING_TASK.system).toContain(`follow printed zhuyin if there is any, otherwise give ${TAIWAN_READING}`)
  })

  it('only gives examples the reading check accepts', () => {
    const examples = [...TAIWAN_READING.matchAll(/(\p{Script=Han}+) (\p{L}+)/gu)].map((m) => [m[1]!, m[2]!])
    expect(examples).toHaveLength(5)
    expect(examples.filter(([hanzi, pinyin]) => checkPinyin(hanzi!, pinyin!) !== 'match')).toEqual([])
  })
})

describe('Japanese tasks', () => {
  const tasks = [vocabTask('ja'), readingTask('ja'), objectNameTask('ja'), objectFindTask('ja'), planTask('ja')]

  it('ask for Japanese, never Mandarin, pinyin tones or Taiwan', () => {
    for (const t of tasks) {
      expect(t.system).toMatch(/Japanese/)
      expect(t.system).not.toMatch(/Mandarin|Taiwan|tone mark|Traditional|zhuyin|Simplified|[很們學]/)
    }
    for (const t of tasks.slice(0, 4)) expect(t.system).toContain(JA_READING)
  })

  it('keep the reply shapes of the Chinese tasks', () => {
    expect(vocabTask('ja')).toMatchObject({ id: VOCAB_TASK.id, geminiSchema: VOCAB_TASK.geminiSchema, jsonSchema: VOCAB_TASK.jsonSchema })
    expect(readingTask('ja')).toMatchObject({ id: READING_TASK.id, geminiSchema: READING_TASK.geminiSchema, jsonSchema: READING_TASK.jsonSchema })
    expect(objectFindTask('ja').jsonSchema).toEqual(OBJECT_FIND_TASK.jsonSchema)
    expect(planTask('ja').jsonSchema).toEqual(PLAN_TASK.jsonSchema)
    expect(readingTask('ja').user('x')).toContain('furigana may be mixed in')
  })

  it('give Snap JLPT levels', () => {
    const levels = (t: JsonTask) => JSON.stringify(t.jsonSchema).match(/"level":\{"type":"string","enum":(\[[^\]]*\])/)![1]
    expect(JSON.parse(levels(objectNameTask('ja'))!)).toEqual(['N5', 'N4', 'N3', 'N2', 'N1'])
    expect(JSON.parse(levels(OBJECT_NAME_TASK)!)).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
  })

  it('show the reply example in kana', () => {
    for (const t of tasks.slice(0, 4)) expect(t.jsonShape).toMatch(/\p{Script=Hiragana}|\p{Script=Katakana}/u)
  })
})
