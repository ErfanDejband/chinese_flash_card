import { describe, expect, it } from 'vitest'
import { checkPinyin } from '@/domain/pinyin/suggest'
import { LEARN_LANGS } from '@/domain/languages'
import { PLAN_TASK, planTask } from '@/pictures/plan'
import { OBJECT_FIND_TASK, OBJECT_NAME_TASK, objectFindTask, objectNameTask } from '@/vision/tasks'
import { READING_TASK, TAIWAN_READING, VOCAB_TASK, readingTask, vocabTask } from './prompt'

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
