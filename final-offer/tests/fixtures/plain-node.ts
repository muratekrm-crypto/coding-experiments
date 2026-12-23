import * as core from '../../src/core/index.ts'
import { sets, type SetId } from '../../src/content/index.ts'

const all: readonly SetId[] = sets
if (typeof core !== 'object') throw new Error('core did not load')
console.log(`${all.length} sets`)
