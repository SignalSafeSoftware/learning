/** Executable refinements shared by native simulation command consumers. */
import { z } from 'zod';
import { zRunEventBody } from '../contracts/delivery/zod.gen.js';
import { portableTemplateJson } from '../content/portableJson.js';
export const simulationEventBodySchema = z
    .unknown()
    .refine(portableTemplateJson)
    .pipe(
        zRunEventBody.omit({ attempt_id: true, enrollment_id: true, run_id: true, step_id: true }),
    )
    .refine((value) => new TextEncoder().encode(JSON.stringify(value.metadata)).byteLength <= 8192);
export type SimulationEventCommand = z.infer<typeof simulationEventBodySchema>;
