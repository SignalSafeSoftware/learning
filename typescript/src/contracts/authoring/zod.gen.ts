// Generated lesson model closure. Run yarn lesson-editor:contracts; do not edit.
import {
    componentSchema,
    patternCheck,
    finiteJsonSchema,
    missingConstraints,
    propertySchema,
    refineConstraints,
    structuralInputSchema,
} from '@signalsafe/api-philosophy/runtime';

import { schemas } from './semantics.gen.js';

import * as z from 'zod';

const createValidatorSchema30 = () =>
    z
        .array(
            z
                .object({
                    label: z.string(),
                    number: z.string().optional(),
                    value: z.string(),
                })
                .catchall(finiteJsonSchema)
        )
        .optional();

const createValidatorSchema29 = () =>
    z.iso
        .datetime({ offset: true, local: true })
        .min(20)
        .max(27)
        .check(
            patternCheck(String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z(?![\s\S])`)
        );

const createValidatorSchema28 = () =>
    z
        .array(
            z.union([
                zSlideHeading,
                zSlideParagraph,
                zSlideCallout,
                zSlideImage,
                zSlideRow,
                zSlideColumn,
                zBootstrapBlock,
                zInteractionBlock,
            ])
        )
        .max(100);

const createValidatorSchema26 = () =>
    z
        .union([
            z.enum([
                'primary',
                'secondary',
                'success',
                'info',
                'warning',
                'danger',
                'light',
                'dark',
            ]),
            z.literal('link'),
        ])
        .optional()
        .default('primary');

const createValidatorSchema24 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length >= 3)
        .refine((value) => Array.from(value).length <= 9)
        .check(
            patternCheck(
                String.raw`^(?:primary|secondary|success|danger|warning|info|light|dark|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)(?![\s\S])`
            )
        );

const createValidatorSchema21 = () =>
    z
        .enum(['primary', 'secondary', 'success', 'info', 'warning', 'danger', 'light', 'dark'])
        .optional()
        .default('primary');

const createValidatorSchema20 = () =>
    z
        .enum(['primary', 'secondary', 'success', 'info', 'warning', 'danger', 'light', 'dark'])
        .optional()
        .default('secondary');

const createValidatorSchema19 = () =>
    z
        .enum([
            'primary',
            'secondary',
            'success',
            'info',
            'warning',
            'danger',
            'light',
            'dark',
            'body',
            'transparent',
        ])
        .nullish();

const createValidatorSchema18 = () =>
    z
        .array(
            z
                .string()
                .refine((value) => Array.from(value).length <= 64)
                .regex(
                    new RegExp(
                        [
                            String.fromCharCode(
                                94,
                                40,
                                63,
                                33,
                                91,
                                92,
                                115,
                                92,
                                83,
                                93,
                                41,
                                124,
                                40,
                                63,
                                58,
                                91,
                                94,
                                92,
                                115,
                                92,
                                120,
                                49,
                                99,
                                45,
                                92,
                                120,
                                49,
                                102,
                                92,
                                120,
                                56,
                                53,
                                93,
                                124,
                                92,
                                117,
                                102,
                                101,
                                102,
                                102,
                                41
                            ),
                        ].join(''),
                        'u'
                    )
                )
        )
        .refine((value) => Array.from(value).length <= 100)
        .optional();

const createValidatorSchema15 = () =>
    z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
        .refine((value) => Array.from(value).length === 36)
        .check(
            patternCheck(
                String.raw`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\s\S])`
            )
        )
        .nullable();

const createValidatorSchema14 = () =>
    z
        .enum(['primary', 'secondary', 'success', 'info', 'warning', 'danger', 'light', 'dark'])
        .nullish();

const createValidatorSchema13 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 64)
        .regex(
            new RegExp(
                [
                    String.fromCharCode(
                        40,
                        63,
                        58,
                        91,
                        94,
                        92,
                        115,
                        92,
                        120,
                        49,
                        99,
                        45,
                        92,
                        120,
                        49,
                        102,
                        92,
                        120,
                        56,
                        53,
                        93,
                        124,
                        92,
                        117,
                        102,
                        101,
                        102,
                        102,
                        41
                    ),
                ].join(''),
                'u'
            )
        );

const createValidatorSchema10 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length === 64)
        .check(
            patternCheck(
                String.raw`^(?:92f8edd6abf246f1e54d3200870b831efbbeffeb0476da888870a946c2c13424|3bdde3cd0944ca8ba8408c90f7f901b31ae076ff92100b01e06cfc434735d13b|9d0550020cf0318f4f098cdf56ae655436d573a622bda4ceeeb596afdd4d0bda)(?![\s\S])`
            )
        );

const createValidatorSchema9 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 200)
        .regex(
            new RegExp(
                [
                    String.fromCharCode(
                        40,
                        63,
                        58,
                        91,
                        94,
                        92,
                        115,
                        92,
                        120,
                        49,
                        99,
                        45,
                        92,
                        120,
                        49,
                        102,
                        92,
                        120,
                        56,
                        53,
                        93,
                        124,
                        92,
                        117,
                        102,
                        101,
                        102,
                        102,
                        41
                    ),
                ].join(''),
                'u'
            )
        );

const createValidatorSchema4 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length <= 32)
        .check(patternCheck(String.raw`^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|%)(?![\s\S])`))
        .nullish();

const createValidatorSchema3 = () =>
    z
        .string()
        .check(
            patternCheck(
                String.raw`^(?:[1-9]\d{0,17}|[1-8]\d{18}|9[0-1]\d{17}|92[0-1]\d{16}|922[0-2]\d{15}|9223[0-2]\d{14}|92233[0-6]\d{13}|922337[0-1]\d{12}|92233720[0-2]\d{10}|922337203[0-5]\d{9}|9223372036[0-7]\d{8}|92233720368[0-4]\d{7}|922337203685[0-3]\d{6}|9223372036854[0-6]\d{5}|92233720368547[0-6]\d{4}|922337203685477[0-4]\d{3}|9223372036854775[0-7]\d{2}|922337203685477580[0-6]|9223372036854775807)(?![\s\S])`
            )
        );

const createValidatorSchema2 = () =>
    z
        .union([
            z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0).lte(5),
            z
                .string()
                .refine((value) => Array.from(value).length <= 32)
                .check(patternCheck(String.raw`^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|%)(?![\s\S])`)),
        ])
        .nullish();

const createValidatorSchema1 = () =>
    z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
        .refine((value) => Array.from(value).length === 36)
        .check(
            patternCheck(
                String.raw`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\s\S])`
            )
        );

const createValidatorShape0 = () => ({
    lineHeight: z.enum(['1', 'sm', 'base', 'lg']).nullish(),
    marginBottom: createValidatorSchema2(),
    marginEnd: createValidatorSchema2(),
    marginLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginStart: createValidatorSchema2(),
    marginTop: createValidatorSchema2(),
    marginXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    maxHeight: createValidatorSchema4(),
    maxWidth: createValidatorSchema4(),
    minHeight: createValidatorSchema4(),
    minWidth: createValidatorSchema4(),
    objectPosition: z.enum(['center', 'top', 'bottom', 'left', 'right']).nullish(),
    opacity: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(100)
        .nullish(),
    overflow: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowX: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowY: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    paddingBottom: createValidatorSchema2(),
    paddingEnd: createValidatorSchema2(),
    paddingLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingStart: createValidatorSchema2(),
    paddingTop: createValidatorSchema2(),
    paddingXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    parentId: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100)
        .nullish(),
});

const createValidatorShape1 = () => ({
    lineHeight: z.enum(['1', 'sm', 'base', 'lg']).nullish(),
    marginBottom: createValidatorSchema2(),
    marginEnd: createValidatorSchema2(),
    marginLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginStart: createValidatorSchema2(),
    marginTop: createValidatorSchema2(),
    marginXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    maxHeight: createValidatorSchema4(),
    maxWidth: createValidatorSchema4(),
    minHeight: createValidatorSchema4(),
    minWidth: createValidatorSchema4(),
});

const createValidatorShape2 = () => ({
    marginBottom: createValidatorSchema2(),
    marginEnd: createValidatorSchema2(),
    marginLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginStart: createValidatorSchema2(),
    marginTop: createValidatorSchema2(),
    marginXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    maxHeight: createValidatorSchema4(),
    maxWidth: createValidatorSchema4(),
    minHeight: createValidatorSchema4(),
    minWidth: createValidatorSchema4(),
});

const createValidatorShape3 = () => ({
    objectPosition: z.enum(['center', 'top', 'bottom', 'left', 'right']).nullish(),
    opacity: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(100)
        .nullish(),
    overflow: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowX: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowY: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    paddingBottom: createValidatorSchema2(),
    paddingEnd: createValidatorSchema2(),
    paddingLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingStart: createValidatorSchema2(),
    paddingTop: createValidatorSchema2(),
    paddingXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    parentId: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100)
        .nullish(),
});

const createValidatorShape4 = () => ({
    overflow: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowX: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowY: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    paddingBottom: createValidatorSchema2(),
    paddingEnd: createValidatorSchema2(),
    paddingLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingStart: createValidatorSchema2(),
    paddingTop: createValidatorSchema2(),
    paddingXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    parentId: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100)
        .nullish(),
});

const createValidatorShape5 = () => ({
    lineHeight: z.enum(['1', 'sm', 'base', 'lg']).nullish(),
    marginBottom: createValidatorSchema2(),
    marginEnd: createValidatorSchema2(),
    marginLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginStart: createValidatorSchema2(),
    marginTop: createValidatorSchema2(),
    marginXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    maxHeight: createValidatorSchema4(),
    maxWidth: createValidatorSchema4(),
});

const createValidatorShape6 = () => ({
    lineHeight: z.enum(['1', 'sm', 'base', 'lg']).nullish(),
    marginBottom: createValidatorSchema2(),
    marginEnd: createValidatorSchema2(),
    marginLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginStart: createValidatorSchema2(),
    marginTop: createValidatorSchema2(),
    marginXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    marginXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
});

const createValidatorShape7 = () => ({
    paddingBottom: createValidatorSchema2(),
    paddingEnd: createValidatorSchema2(),
    paddingLg: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingMd: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingSm: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingStart: createValidatorSchema2(),
    paddingTop: createValidatorSchema2(),
    paddingXl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
    paddingXxl: z
        .string()
        .refine((value) => Array.from(value).length <= 160)
        .nullish(),
});

const createValidatorShape8 = () => ({
    display: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
    displayHeading: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    displayLg: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
    displayMd: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
    displaySm: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
    displayXl: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
    displayXxl: z
        .enum(['none', 'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid'])
        .nullish(),
});

const createValidatorShape9 = () => ({
    alignSelf: z.enum(['auto', 'start', 'end', 'center', 'baseline', 'stretch']).nullish(),
    alignment: z.enum(['start', 'center', 'end']).nullish(),
    ariaLabel: z
        .string()
        .refine((value) => Array.from(value).length <= 1000)
        .nullish(),
    background: createValidatorSchema19(),
    border: z.enum(['all', 'top', 'bottom', 'start', 'end', 'none']).nullish(),
    borderColor: createValidatorSchema14(),
    borderWidth: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(5)
        .nullish(),
});

const createValidatorShape10 = () => ({
    ariaLabel: z
        .string()
        .refine((value) => Array.from(value).length <= 1000)
        .nullish(),
    background: createValidatorSchema19(),
    border: z.enum(['all', 'top', 'bottom', 'start', 'end', 'none']).nullish(),
    borderColor: createValidatorSchema14(),
    borderWidth: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(5)
        .nullish(),
    colorMode: z.enum(['light', 'dark']).nullish(),
    cssClasses: z
        .string()
        .refine((value) => Array.from(value).length <= 1024)
        .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
        .nullish(),
});

const createValidatorShape11 = () => ({
    background: createValidatorSchema19(),
    border: z.enum(['all', 'top', 'bottom', 'start', 'end', 'none']).nullish(),
    borderColor: createValidatorSchema14(),
    borderWidth: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(5)
        .nullish(),
});

const createValidatorShape12 = () => ({
    textColor: z
        .enum([
            'primary',
            'secondary',
            'success',
            'danger',
            'warning',
            'info',
            'light',
            'dark',
            'body',
            'muted',
            'white',
        ])
        .nullish(),
    textDecoration: z.enum(['none', 'underline', 'line-through']).nullish(),
    textTransform: z.enum(['lowercase', 'uppercase', 'capitalize']).nullish(),
    textWrap: z.enum(['wrap', 'nowrap', 'break']).nullish(),
});

const createValidatorShape13 = () => ({
    flexGrow: z.boolean().nullish(),
    flexShrink: z.boolean().nullish(),
    fontSize: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    fontWeight: z.enum(['light', 'normal', 'medium', 'semibold', 'bold']).nullish(),
    heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
    id: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100),
});

const createValidatorShape14 = () => ({
    fontSize: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    fontWeight: z.enum(['light', 'normal', 'medium', 'semibold', 'bold']).nullish(),
    heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
    id: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100),
});

const createValidatorShape15 = () => ({
    flexGrow: z.boolean().nullish(),
    flexShrink: z.boolean().nullish(),
    fontSize: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    fontWeight: z.enum(['light', 'normal', 'medium', 'semibold', 'bold']).nullish(),
    heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
});

const createValidatorShape16 = () => ({
    maxHeight: createValidatorSchema4(),
    maxWidth: createValidatorSchema4(),
});

const createValidatorShape17 = () => ({
    minHeight: createValidatorSchema4(),
    minWidth: createValidatorSchema4(),
});

const createValidatorShape18 = () => ({
    overflow: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowX: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
    overflowY: z.enum(['visible', 'hidden', 'auto', 'scroll']).nullish(),
});

const createValidatorShape19 = () => ({
    fontSize: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    fontWeight: z.enum(['light', 'normal', 'medium', 'semibold', 'bold']).nullish(),
    heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
});

const createValidatorShape20 = () => ({
    flexGrow: z.boolean().nullish(),
    flexShrink: z.boolean().nullish(),
    fontSize: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(6)
        .nullish(),
    fontWeight: z.enum(['light', 'normal', 'medium', 'semibold', 'bold']).nullish(),
});

const createValidatorShape21 = () => ({
    alignSelf: z.enum(['auto', 'start', 'end', 'center', 'baseline', 'stretch']).nullish(),
    alignment: z.enum(['start', 'center', 'end']).nullish(),
    ariaLabel: z
        .string()
        .refine((value) => Array.from(value).length <= 1000)
        .nullish(),
});

const createValidatorShape22 = () => ({
    rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
    shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
    spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
});

const createValidatorShape23 = () => ({
    objectPosition: z.enum(['center', 'top', 'bottom', 'left', 'right']).nullish(),
    opacity: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(100)
        .nullish(),
});

const createValidatorShape24 = () => ({
    rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
    shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
});

const createValidatorShape25 = () => ({
    alignSelf: z.enum(['auto', 'start', 'end', 'center', 'baseline', 'stretch']).nullish(),
    alignment: z.enum(['start', 'center', 'end']).nullish(),
});

const createValidatorShape26 = () => ({
    verticalAlign: z.enum(['baseline', 'top', 'middle', 'bottom']).nullish(),
    widthValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
});

const createValidatorShape27 = () => ({
    heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
    id: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100),
});

const createValidatorShape28 = () => ({
    colorMode: z.enum(['light', 'dark']).nullish(),
    cssClasses: z
        .string()
        .refine((value) => Array.from(value).length <= 1024)
        .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
        .nullish(),
});

const createValidatorShape29 = () => ({
    shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
    spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
});

const createValidatorShape30 = () => ({
    published_at: zStaffLessonTime,
    release_id: createValidatorSchema1(),
});

const createValidatorShape32 = () => ({
    categories: z
        .array(createValidatorSchema13())
        .refine((value) => Array.from(value).length <= 100)
        .optional(),
    category: z
        .string()
        .refine((value) => Array.from(value).length <= 64)
        .optional(),
});

const createValidatorShape34 = () => ({
    page: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0).lte(10000),
    pageSize: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(1).lte(100),
});

const createValidatorShape35 = () => ({
    categories: z
        .array(createValidatorSchema13())
        .refine((value) => Array.from(value).length <= 100)
        .optional(),
    category: z
        .string()
        .refine((value) => Array.from(value).length <= 32)
        .optional(),
    description: z
        .string()
        .refine((value) => Array.from(value).length <= 16000)
        .optional(),
});

const createValidatorShape36 = () => ({
    categories: createValidatorSchema18(),
    category: z
        .string()
        .refine((value) => Array.from(value).length <= 64)
        .regex(
            new RegExp(
                [
                    String.fromCharCode(
                        94,
                        40,
                        63,
                        33,
                        91,
                        92,
                        115,
                        92,
                        83,
                        93,
                        41,
                        124,
                        40,
                        63,
                        58,
                        91,
                        94,
                        92,
                        115,
                        92,
                        120,
                        49,
                        99,
                        45,
                        92,
                        120,
                        49,
                        102,
                        92,
                        120,
                        56,
                        53,
                        93,
                        124,
                        92,
                        117,
                        102,
                        101,
                        102,
                        102,
                        41
                    ),
                ].join(''),
                'u'
            )
        )
        .optional(),
});

const createValidatorShape37 = () => ({
    estimated_minutes: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(32767)
        .nullable(),
    key: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 50),
    lesson_id: createValidatorSchema1(),
});

const createValidatorShape38 = () => ({
    release_id: createValidatorSchema1(),
    template_id: createValidatorSchema1(),
    version: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(2147483647),
});

const createValidatorShape39 = () => ({
    operation_id: createValidatorSchema1(),
    release_id: createValidatorSchema1(),
});

const createValidatorShape40 = () => ({
    scenario_id: createValidatorSchema1(),
    slug: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 50),
    title: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 200),
});

const createValidatorShape41 = () => ({
    content_json_text: z
        .string()
        .refine((value) => Array.from(value).length <= 2000000)
        .nullish(),
    content_markdown: z.string().refine((value) => Array.from(value).length <= 1000000),
    description: z.string().refine((value) => Array.from(value).length <= 16000),
    key: z.string().refine((value) => Array.from(value).length <= 50),
    kind: z.literal('lesson'),
    minutes: z.string().refine((value) => Array.from(value).length <= 5),
    short_takeaway: z.string().refine((value) => Array.from(value).length <= 200),
    source_release_id: createValidatorSchema15(),
    summary: z.string().refine((value) => Array.from(value).length <= 32000),
    title: z.string().refine((value) => Array.from(value).length <= 200),
    topics: z.array(zStaffTopicDraft).max(100),
    version: z.string().refine((value) => Array.from(value).length <= 10),
});

const createValidatorShape42 = () => ({
    version: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(2147483647),
    withdrawn_at: zStaffLessonTime.nullable(),
});

const createValidatorShape43 = () => ({
    reply_to: zStaffSimulatorReference.nullable(),
    simulator_json: zDeviceJson,
    template_id: createValidatorSchema1(),
    thread_id: zTemplateText.nullable(),
    topics: z.array(zLessonTopicSnapshotWire).max(100),
    variant_group: zTemplateText.nullable(),
    variant_weight: zTemplateWeight,
});

const createValidatorShape44 = () => ({
    attachment_behavior: z.string().refine((value) => Array.from(value).length <= 24),
    attachment_name: z.string().refine((value) => Array.from(value).length <= 255),
    attachment_type: z.string().refine((value) => Array.from(value).length <= 64),
    browser: zStaffSimulatorBrowserOutput.nullable(),
    channel: z.enum(['email', 'sms', 'phone', 'browser']),
    content_json: zJsonObjectOutput,
    description: z.string().refine((value) => Array.from(value).length <= 16000),
    device_contract: createValidatorSchema10(),
});

const createValidatorShape45 = () => ({
    short_takeaway: z.string().refine((value) => Array.from(value).length <= 200),
    summary: z.string().refine((value) => Array.from(value).length <= 32000),
    title: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 200),
});

const createValidatorShape47 = () => ({
    key: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 64)
        .check(patternCheck(String.raw`^[a-z][a-z0-9_]*(?![\s\S])`)),
    name: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 120)
        .check(patternCheck(String.raw`\S`)),
    position: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(10000),
    text_color: z
        .string()
        .refine((value) => Array.from(value).length >= 3)
        .refine((value) => Array.from(value).length <= 9)
        .check(
            patternCheck(
                String.raw`^(?:primary|secondary|success|danger|warning|info|light|dark|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)(?![\s\S])`
            )
        )
        .nullish(),
});

const createValidatorShape48 = () => ({
    content_markdown: z.string().refine((value) => Array.from(value).length <= 1000000),
    content_updated_at: zStaffLessonTime.nullable(),
    description: z.string().refine((value) => Array.from(value).length <= 16000),
});

const createValidatorShape49 = () => ({
    captionsLabel: z
        .string()
        .refine((value) => Array.from(value).length <= 2000)
        .optional()
        .default('Captions'),
    captionsLanguage: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100)
        .optional()
        .default('en'),
    captionsSrc: z
        .string()
        .refine((value) => Array.from(value).length <= 2048)
        .optional()
        .default(''),
    colorMode: z.enum(['light', 'dark']).nullish(),
    controls: z.boolean().optional().default(true),
    cssClasses: z
        .string()
        .refine((value) => Array.from(value).length <= 1024)
        .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
        .nullish(),
});

const createValidatorShape50 = () => ({
    key: createValidatorSchema13(),
    name: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 120)
        .regex(
            new RegExp(
                [
                    String.fromCharCode(
                        40,
                        63,
                        58,
                        91,
                        94,
                        92,
                        115,
                        92,
                        120,
                        49,
                        99,
                        45,
                        92,
                        120,
                        49,
                        102,
                        92,
                        120,
                        56,
                        53,
                        93,
                        124,
                        92,
                        117,
                        102,
                        101,
                        102,
                        102,
                        41
                    ),
                ].join(''),
                'u'
            )
        ),
});

const createValidatorShape52 = () => ({
    course_id: createValidatorSchema1(),
    dependencies_available: z.boolean(),
    description: z
        .string()
        .refine((value) => Array.from(value).length <= 16000)
        .optional(),
    digest: z
        .string()
        .refine((value) => Array.from(value).length === 64)
        .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
});

const createValidatorShape53 = () => ({
    from: z.string(),
    from_addr: z.string().optional(),
    from_display_name: z.string().optional(),
    id: z.string(),
    links: z
        .array(
            z
                .object({
                    href: z.string(),
                    text: z.string(),
                    title: z.string().optional(),
                })
                .catchall(finiteJsonSchema)
        )
        .optional(),
    reply_to: z.string().optional(),
    return_path: z.string().optional(),
    snippet: z.string().optional(),
    subject: z.string(),
    to: z.string().optional(),
    unread: z.boolean().optional(),
});

const createValidatorShape54 = () => ({
    created_at: zStaffLessonTime,
    digest: z
        .string()
        .refine((value) => Array.from(value).length === 64)
        .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
});

const createValidatorShape55 = () => ({
    size: z.enum(['sm', 'lg']).nullish(),
    spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
    targetId: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100)
        .nullish(),
    targetKey: z
        .string()
        .refine((value) => Array.from(value).length <= 200)
        .nullish(),
    text: z
        .string()
        .refine((value) => Array.from(value).length <= 2000)
        .optional()
        .default('Button'),
});

const createValidatorShape56 = () => ({
    difficulty: z.string().refine((value) => Array.from(value).length <= 16),
    key: zTemplateText,
    simulator_json: zDeviceJson,
    variant_id: createValidatorSchema1(),
    weight: zTemplateWeight,
});

const createValidatorShape58 = () => ({
    course_id: createValidatorSchema1(),
    description: z
        .string()
        .refine((value) => Array.from(value).length <= 16000)
        .optional(),
    final_scenario: zStaffCourseStep.nullish(),
});

const createValidatorShape59 = () => ({
    href: z
        .string()
        .refine((value) => Array.from(value).length <= 2048)
        .nullish(),
    id: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 100),
});

const createValidatorShape60 = () => ({
    digest: z
        .string()
        .refine((value) => Array.from(value).length === 64)
        .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
    lessons_relation_status: zRelationStatus.nullish(),
});

const createValidatorShape62 = () => ({
    name: z.string().refine((value) => Array.from(value).length <= 200),
    source_release_id: createValidatorSchema15(),
});

const createValidatorShape63 = () => ({
    relation_status: zRelationStatusSummary.nullish(),
    total: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(9007199254740991),
});

const createValidatorShape64 = () => ({
    xl: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(12)
        .nullish(),
    xs: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(12)
        .optional()
        .default(6),
    xxl: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(12)
        .nullish(),
});

const createValidatorShape65 = () => ({
    topics: z.array(zLessonTopicSnapshotWire).max(100),
    version: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(2147483647),
});

const createValidatorShape66 = () => ({
    rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
    rowSpan: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(100)
        .optional()
        .default(1),
});

const createValidatorShape67 = () => ({
    alt: z.string().refine((value) => Array.from(value).length <= 1000),
    ariaLabel: z
        .string()
        .refine((value) => Array.from(value).length <= 1000)
        .nullish(),
    aspectRatio: z.enum(['1x1', '4x3', '16x9', '21x9']).nullish(),
});

const createValidatorShape68 = () => ({
    group_members: z.array(zStaffSimulatorReference).max(100),
    key: zTemplateText,
    messages: z.array(zJsonObjectOutput).max(1000),
    name: z
        .string()
        .refine((value) => Array.from(value).length >= 1)
        .refine((value) => Array.from(value).length <= 200),
});

const createValidatorShape69 = () => ({
    duration_seconds: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(9007199254740991)
        .optional(),
    id: z.string(),
    name: z.string().optional(),
    number: z.string().optional(),
    timestamp: z.string().optional(),
});

const createValidatorShape70 = () => ({
    action: z
        .enum([
            'none',
            'link',
            'toggle',
            'show',
            'hide',
            'select-tab',
            'next-slide',
            'previous-slide',
        ])
        .optional()
        .default('none'),
    active: z.boolean().nullish(),
});

const createValidatorShape71 = () => ({
    sm: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(1)
        .lte(12)
        .nullish(),
    spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
});

const createValidatorShape72 = () => ({
    attachment_behavior: z.string().optional(),
    attachment_name: z.string().optional(),
    attachment_type: z.string().optional(),
    bcc: z.string().optional(),
});

const createValidatorShape74 = () => ({
    logo_url: z.string().refine((value) => Array.from(value).length <= 512),
    page_layout: z.string().refine((value) => Array.from(value).length <= 64),
});

const createValidatorShape75 = () => ({
    lineHeight: z.enum(['1', 'sm', 'base', 'lg']).nullish(),
    loop: z.boolean().optional().default(false),
});

const createValidatorShape76 = () => ({
    simulator: zJsonObjectOutput,
    simulator_content: zJsonObjectOutput.nullish(),
    simulator_source: zLessonSimulatorSource.nullish(),
});

export const zAccordionItemProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        eventKey: z.string().refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zAccordionProps = z
    .object({
        ...createValidatorShape25(),
        alwaysOpen: z.boolean().optional().default(false),
        ...createValidatorShape10(),
        defaultActiveKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        ...createValidatorShape8(),
        flexGrow: z.boolean().nullish(),
        flexShrink: z.boolean().nullish(),
        flush: z.boolean().optional().default(false),
        ...createValidatorShape14(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zAlertProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        dismissible: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        variant: z
            .enum(['primary', 'secondary', 'success', 'info', 'warning', 'danger', 'light', 'dark'])
            .optional()
            .default('info'),
        ...createValidatorShape26(),
    })
    .strict();

export const zAudioProps = z
    .object({
        ...createValidatorShape21(),
        autoPlay: z.boolean().optional().default(false),
        ...createValidatorShape11(),
        ...createValidatorShape49(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape75(),
        ...createValidatorShape2(),
        muted: z.boolean().optional().default(false),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        src: z
            .string()
            .refine((value) => Array.from(value).length <= 2048)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zBadgeProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        element: z.enum(['div', 'span']).optional().default('span'),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        pill: z.boolean().optional().default(false),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 2000),
        ...createValidatorShape12(),
        variant: createValidatorSchema21(),
        ...createValidatorShape26(),
    })
    .strict();

export const zBootstrapProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zBreadcrumbItemProps = z
    .object({
        active: z.boolean().optional().default(false),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape15(),
        ...createValidatorShape59(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zBreadcrumbProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zButtonGroupProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        vertical: z.boolean().optional().default(false),
        ...createValidatorShape26(),
    })
    .strict();

export const zButtonProps = z
    .object({
        ...createValidatorShape70(),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape15(),
        ...createValidatorShape59(),
        ...createValidatorShape1(),
        newWindow: z.boolean().optional().default(false),
        ...createValidatorShape23(),
        outline: z.boolean().optional().default(false),
        ...createValidatorShape4(),
        ...createValidatorShape24(),
        ...createValidatorShape55(),
        ...createValidatorShape12(),
        variant: createValidatorSchema26(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCardImageProps = z
    .object({
        ...createValidatorShape25(),
        ...createValidatorShape67(),
        ...createValidatorShape11(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape1(),
        objectFit: z.enum(['contain', 'cover', 'fill', 'scale-down', 'none']).nullish(),
        ...createValidatorShape3(),
        position: z.enum(['top', 'bottom']).optional().default('top'),
        ...createValidatorShape22(),
        src: z.string().refine((value) => Array.from(value).length <= 2048),
        ...createValidatorShape12(),
        thumbnail: z.boolean().nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCardLinkProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape15(),
        href: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 2048),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 2000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCardSubtitleProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        element: z.enum(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']).optional().default('h6'),
        ...createValidatorShape20(),
        format: z.enum(['plain', 'html']),
        ...createValidatorShape27(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCardTitleProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        element: z.enum(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']).optional().default('h5'),
        ...createValidatorShape20(),
        format: z.enum(['plain', 'html']),
        ...createValidatorShape27(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCarouselItemProps = z
    .object({
        ...createValidatorShape9(),
        caption: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        eventKey: z.string().refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zCarouselProps = z
    .object({
        ...createValidatorShape9(),
        colorMode: z.enum(['light', 'dark']).nullish(),
        controls: z.boolean().optional().default(true),
        cssClasses: z
            .string()
            .refine((value) => Array.from(value).length <= 1024)
            .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
            .nullish(),
        defaultActiveKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        ...createValidatorShape8(),
        fade: z.boolean().optional().default(false),
        ...createValidatorShape13(),
        indicators: z.boolean().optional().default(true),
        interval: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(120000)
            .optional()
            .default(0),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCategoryValues = z
    .object({
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        ...createValidatorShape50(),
    })
    .strict();

export const zCloseButtonProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default('Close'),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zCollectionLinks = z
    .object({
        first: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 131072),
        last: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 131072)
            .nullable(),
        next: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 131072)
            .nullable(),
        previous: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 131072)
            .nullable(),
        self: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 131072),
    })
    .strict();

export const zContainerProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        flexGrow: z.boolean().nullish(),
        flexShrink: z.boolean().nullish(),
        fluid: z
            .union([z.boolean(), z.enum(['sm', 'md', 'lg', 'xl', 'xxl'])])
            .optional()
            .default(false),
        ...createValidatorShape14(),
        ...createValidatorShape1(),
        ...createValidatorShape23(),
        ...createValidatorShape18(),
        padding: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .optional()
            .default(3),
        ...createValidatorShape7(),
        parentId: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100)
            .nullish(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zContentListProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        inline: z.boolean().optional().default(false),
        ...createValidatorShape1(),
        ...createValidatorShape23(),
        ordered: z.boolean().optional().default(false),
        ...createValidatorShape4(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        unstyled: z.boolean().optional().default(false),
        ...createValidatorShape26(),
    })
    .strict();

export const zDeviceJson = structuralInputSchema(componentSchema(schemas, 'DeviceJson'), schemas)
    .pipe(
        z
            .object({
                contacts: z
                    .array(
                        z
                            .object({
                                display_name: z.string(),
                                email: z.string().optional(),
                                email_addresses: createValidatorSchema30(),
                                id: z.string(),
                                number: z.string().optional(),
                                phone_numbers: createValidatorSchema30(),
                            })
                            .catchall(finiteJsonSchema)
                    )
                    .optional(),
                device: z
                    .object({
                        main_menu_items: z
                            .array(
                                z
                                    .object({
                                        app: z
                                            .enum([
                                                'email',
                                                'messages',
                                                'internet',
                                                'phone',
                                                'home',
                                            ])
                                            .optional(),
                                        id: z.string(),
                                        label: z.string(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        secondary_defaults: z
                            .object({
                                email: z.string().optional(),
                                home: z.string().optional(),
                                internet: z.string().optional(),
                                messages: z.string().optional(),
                                phone: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                directory: z
                    .array(
                        z
                            .object({
                                contact_id: z.string().nullish(),
                                description: z.string().nullish(),
                                id: z.string(),
                                label: z.string(),
                                number: z.string().nullish(),
                                url: z.string().nullish(),
                            })
                            .catchall(finiteJsonSchema)
                    )
                    .optional(),
                email: z
                    .object({
                        detail: z
                            .object({
                                ...createValidatorShape72(),
                                body: z.string(),
                                cc: z.string().optional(),
                                date_at: z.string().optional(),
                                ...createValidatorShape53(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        messages: z
                            .array(
                                z
                                    .object({
                                        ...createValidatorShape72(),
                                        body: z.string().optional(),
                                        cc: z.string().optional(),
                                        date_at: z.string().optional(),
                                        folder_id: z.string(),
                                        ...createValidatorShape53(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                entry_point: z
                    .object({
                        app: z.enum(['email', 'messages', 'internet', 'phone', 'home']),
                        screen: z.string(),
                        target: z
                            .union([
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['conversation']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['email']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['contact']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['call']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['photo']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['vault-entry']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        folder: z.string().nullable(),
                                        kind: z.enum(['vault-folder']),
                                    })
                                    .catchall(finiteJsonSchema),
                            ])
                            .optional(),
                    })
                    .catchall(finiteJsonSchema),
                home: z
                    .object({
                        home: z
                            .object({
                                widgets: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                label: z.string().optional(),
                                                type: z.string().optional(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        settings: z
                            .object({
                                sections: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                title: z.string(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        store: z
                            .object({
                                featured_apps: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                name: z.string(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                internet: z
                    .object({
                        forms: z
                            .array(
                                z
                                    .object({
                                        fields: z.array(
                                            z
                                                .object({
                                                    label: z.string(),
                                                    name: z.string(),
                                                    type: z.enum(['text', 'password', 'email']),
                                                })
                                                .catchall(finiteJsonSchema)
                                        ),
                                        id: z.string(),
                                        page_id: z.string().optional(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        pages: z
                            .array(
                                z
                                    .object({
                                        buttons: z
                                            .array(
                                                z
                                                    .object({
                                                        href: z.string().optional(),
                                                        label: z.string().optional(),
                                                        target_page_id: z.string().optional(),
                                                    })
                                                    .catchall(finiteJsonSchema)
                                            )
                                            .optional(),
                                        content: z.string().optional(),
                                        id: z.string(),
                                        layout: z.string().optional(),
                                        logo_url: z.string().nullish(),
                                        show_media_placeholder: z.boolean().optional(),
                                        submit_target_page_id: z.string().nullish(),
                                        title: z.string(),
                                        url: z.string(),
                                        warning_banner: z.string().nullish(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                messages: z
                    .object({
                        thread_detail: z
                            .object({
                                id: z.string().optional(),
                                last_at: z.string().optional(),
                                messages: z.array(
                                    z
                                        .object({
                                            attachment: z
                                                .object({
                                                    label: z.string(),
                                                    url: z.string().optional(),
                                                })
                                                .catchall(finiteJsonSchema)
                                                .optional(),
                                            delay_seconds: z.number().optional(),
                                            from: z.enum(['them', 'me']),
                                            id: z.string().optional(),
                                            sender_number: z.string().optional(),
                                            text: z.string(),
                                            timestamp: z.string().optional(),
                                        })
                                        .catchall(finiteJsonSchema)
                                ),
                                sender_display_name: z.string().optional(),
                                sender_number: z.string().optional(),
                                unread: z.boolean().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        threads: z
                            .array(
                                z
                                    .object({
                                        contact_name: z.string().optional(),
                                        contact_number: z.string().optional(),
                                        id: z.string(),
                                        last_at: z.string().optional(),
                                        snippet: z.string().optional(),
                                        unread: z.boolean().optional(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                phone: z
                    .object({
                        calls: z
                            .array(
                                z
                                    .object({
                                        avatar_url: z.string().optional(),
                                        caller_title: z.string().optional(),
                                        ...createValidatorShape69(),
                                        transcript: z.string().optional(),
                                        type: z.enum([
                                            'incoming',
                                            'calling',
                                            'received',
                                            'accepted',
                                            'missed',
                                            'voicemail',
                                            'unanswered',
                                            'cancelled',
                                            'declined',
                                            'outgoing',
                                        ]),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        contacts: z.array(z.string()).optional(),
                        dial: z
                            .object({
                                digits: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        history: z
                            .array(
                                z
                                    .object({
                                        direction: z
                                            .enum(['in', 'out', 'missed', 'voicemail'])
                                            .optional(),
                                        ...createValidatorShape69(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        incoming_call: z
                            .object({
                                avatar_url: z.string().optional(),
                                caller_name: z.string().optional(),
                                caller_title: z.string().optional(),
                                phone_number: z.string().optional(),
                                transcript: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        voicemail: z
                            .object({
                                caller_name: z.string().optional(),
                                phone_number: z.string().optional(),
                                timestamp: z.string().optional(),
                                transcript: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                schema_version: z.literal(1).optional(),
            })
            .catchall(finiteJsonSchema)
    )
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(componentSchema(schemas, 'DeviceJson'), value, schemas, []),
            context
        )
    );

export const zDividerProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        direction: z.enum(['horizontal', 'vertical']).optional().default('horizontal'),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zDropdownItemProps = z
    .object({
        ...createValidatorShape70(),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        eventKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .nullish(),
        ...createValidatorShape15(),
        ...createValidatorShape59(),
        ...createValidatorShape1(),
        newWindow: z.boolean().optional().default(false),
        ...createValidatorShape23(),
        outline: z.boolean().optional().default(false),
        ...createValidatorShape4(),
        ...createValidatorShape24(),
        ...createValidatorShape55(),
        ...createValidatorShape12(),
        variant: createValidatorSchema26(),
        ...createValidatorShape26(),
    })
    .strict();

export const zDropdownProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape1(),
        nav: z.boolean().nullish(),
        ...createValidatorShape3(),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        split: z.boolean().nullish(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default('Options'),
        ...createValidatorShape12(),
        variant: createValidatorSchema20(),
        ...createValidatorShape26(),
    })
    .strict();

export const zEmbedProps = z
    .object({
        ...createValidatorShape25(),
        allowFullScreen: z.boolean().optional().default(true),
        ...createValidatorShape10(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        src: z
            .string()
            .refine((value) => Array.from(value).length <= 2048)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zEmptyContentRequest = z
    .object({})
    .strict()
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(componentSchema(schemas, 'EmptyContentRequest'), value, schemas, []),
            context
        )
    );

export const zFormLabelProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape20(),
        format: z.enum(['plain', 'html']),
        heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
        htmlFor: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100)
            .nullish(),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zGroupProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        element: z
            .enum(['div', 'section', 'article', 'aside', 'form', 'fieldset', 'nav', 'ul', 'li'])
            .optional()
            .default('div'),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zInputGroupProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zJsonValueInput = finiteJsonSchema;

export const zJsonObjectInput = z.record(z.string(), zJsonValueInput);

export const zJsonValueOutput = finiteJsonSchema;

export const zJsonObjectOutput = z.record(z.string(), zJsonValueOutput);

export const zLessonSimulatorStaffDraftSource = z
    .object({
        draft_id: createValidatorSchema1(),
        kind: z.literal('staff-draft'),
        name: z.string().refine((value) => Array.from(value).length <= 200),
        template_id: createValidatorSchema1(),
        updated_at: createValidatorSchema29(),
    })
    .strict();

export const zLessonSimulatorStaffReleaseSource = z
    .object({
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        kind: z.literal('staff-release'),
        name: z.string().refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape38(),
    })
    .strict();

export const zListGroupItemProps = z
    .object({
        active: z.boolean().optional().default(false),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        variant: createValidatorSchema14(),
        ...createValidatorShape26(),
    })
    .strict();

export const zListGroupProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        flexGrow: z.boolean().nullish(),
        flexShrink: z.boolean().nullish(),
        flush: z.boolean().optional().default(false),
        ...createValidatorShape19(),
        horizontal: z.boolean().optional().default(false),
        horizontalBreakpoint: z.enum(['sm', 'md', 'lg', 'xl', 'xxl']).nullish(),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape1(),
        numbered: z.boolean().optional().default(false),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zModalProps = z
    .object({
        ...createValidatorShape9(),
        centered: z.boolean().optional().default(true),
        closeButton: z.boolean().optional().default(true),
        ...createValidatorShape28(),
        defaultOpen: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        inline: z.boolean().nullish(),
        ...createValidatorShape0(),
        rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
        scrollable: z.boolean().optional().default(true),
        shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
        size: z.enum(['sm', 'lg', 'xl', 'fullscreen']).optional().default('lg'),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zNavbarProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        expand: z.enum(['sm', 'md', 'lg', 'xl', 'xxl']).optional().default('lg'),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zNavigationLinkProps = z
    .object({
        active: z.boolean().optional().default(false),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        eventKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .nullish(),
        ...createValidatorShape15(),
        href: z
            .string()
            .refine((value) => Array.from(value).length <= 2048)
            .optional()
            .default('#'),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default('Link'),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zNavigationProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultActiveKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape1(),
        navbar: z.boolean().optional().default(false),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        variant: z.enum(['tabs', 'pills', 'underline']).nullish(),
        vertical: z.boolean().optional().default(false),
        ...createValidatorShape26(),
    })
    .strict();

export const zOffcanvasProps = z
    .object({
        ...createValidatorShape21(),
        backdrop: z.boolean().optional().default(true),
        ...createValidatorShape11(),
        closeButton: z.boolean().optional().default(true),
        ...createValidatorShape28(),
        defaultOpen: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        placement: z.enum(['start', 'end', 'top', 'bottom']).optional().default('end'),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zOutcomeValues = z
    .object({
        color: createValidatorSchema24(),
        ...createValidatorShape47(),
    })
    .strict();

export const zPaginationItemProps = z
    .object({
        active: z.boolean().optional().default(false),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default('1'),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zPaginationProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zPlaceholderButtonProps = z
    .object({
        ...createValidatorShape25(),
        animation: z.enum(['glow', 'wave']).nullish().default('glow'),
        ...createValidatorShape10(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        lg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        ...createValidatorShape5(),
        md: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        ...createValidatorShape17(),
        ...createValidatorShape3(),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        ...createValidatorShape71(),
        ...createValidatorShape12(),
        variant: createValidatorSchema20(),
        ...createValidatorShape26(),
        ...createValidatorShape64(),
    })
    .strict();

export const zPlaceholderProps = z
    .object({
        ...createValidatorShape25(),
        animation: z.enum(['glow', 'wave']).nullish().default('glow'),
        ...createValidatorShape10(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        lg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        ...createValidatorShape5(),
        md: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        ...createValidatorShape17(),
        ...createValidatorShape3(),
        ...createValidatorShape24(),
        size: z.enum(['xs', 'sm', 'lg']).nullish(),
        ...createValidatorShape71(),
        ...createValidatorShape12(),
        variant: createValidatorSchema20(),
        ...createValidatorShape26(),
        ...createValidatorShape64(),
    })
    .strict();

export const zPopoverProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        placement: z.enum(['top', 'bottom', 'start', 'end']).optional().default('end'),
        ...createValidatorShape22(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        triggerText: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zPracticeCheckProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultChecked: z.boolean().optional().default(false),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape1(),
        name: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        type: z.enum(['checkbox', 'switch', 'radio']).optional().default('checkbox'),
        ...createValidatorShape26(),
    })
    .strict();

export const zPracticeInputProps = z
    .object({
        ...createValidatorShape9(),
        colorMode: z.enum(['light', 'dark']).nullish(),
        controlOnly: z.boolean().nullish(),
        cssClasses: z
            .string()
            .refine((value) => Array.from(value).length <= 1024)
            .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
            .nullish(),
        defaultValue: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        feedback: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .nullish(),
        flexGrow: z.boolean().nullish(),
        flexShrink: z.boolean().nullish(),
        floating: z.boolean().nullish(),
        ...createValidatorShape19(),
        helpText: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .nullish(),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        label: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape0(),
        placeholder: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        plaintext: z.boolean().nullish(),
        readOnly: z.boolean().nullish(),
        required: z.boolean().optional().default(false),
        rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
        rows: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(30)
            .nullish(),
        shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        type: z
            .enum(['text', 'email', 'number', 'textarea', 'password', 'file', 'search'])
            .optional()
            .default('text'),
        validation: z.enum(['valid', 'invalid']).nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zPracticeOption = z
    .object({
        disabled: z.boolean().optional().default(false),
        label: z.string().refine((value) => Array.from(value).length <= 2000),
        value: z.string().refine((value) => Array.from(value).length <= 200),
    })
    .strict();

export const zPracticeRangeProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultValue: z.number().optional().default(50),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape6(),
        max: z.number().optional().default(100),
        ...createValidatorShape16(),
        min: z.number().optional().default(0),
        ...createValidatorShape17(),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        step: z.number().gt(0).optional().default(1),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zPracticeSelectProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultValue: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape1(),
        multiple: z.boolean().nullish(),
        ...createValidatorShape23(),
        options: z.array(zPracticeOption).max(50).optional(),
        ...createValidatorShape4(),
        required: z.boolean().optional().default(false),
        ...createValidatorShape24(),
        size: z.enum(['sm', 'lg']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zProgressProps = z
    .object({
        ...createValidatorShape25(),
        animated: z.boolean().optional().default(false),
        ...createValidatorShape10(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape6(),
        max: z.number().optional().default(100),
        ...createValidatorShape16(),
        min: z.number().optional().default(0),
        ...createValidatorShape17(),
        ...createValidatorShape3(),
        ...createValidatorShape22(),
        striped: z.boolean().optional().default(false),
        ...createValidatorShape12(),
        value: z.number().optional().default(0),
        variant: createValidatorSchema21(),
        ...createValidatorShape26(),
    })
    .strict();

export const zRatioProps = z
    .object({
        ...createValidatorShape21(),
        aspectRatio: z.enum(['1x1', '4x3', '16x9', '21x9']).optional().default('16x9'),
        ...createValidatorShape11(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zRelationStatus = z
    .object({
        all: z.boolean(),
        any: z.boolean(),
        count: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0),
        pending: z
            .string()
            .check(patternCheck(String.raw`^(attach|detach)$`))
            .nullish(),
        total: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(10000),
    })
    .strict();

export const zRelationStatusSummary = z
    .object({
        total: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(10000),
    })
    .strict();

export const zRevealProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultOpen: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zRichTextProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape20(),
        format: z.enum(['plain', 'html']),
        ...createValidatorShape27(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zScenarioSimulatorSnapshot = z
    .object({
        channel: z.enum(['email', 'sms', 'phone', 'browser']),
        device_contract: createValidatorSchema10(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        payload: zDeviceJson,
        snapshot_format: z.literal('scenario-template-v1'),
        template_id: createValidatorSchema1(),
        template_release_id: createValidatorSchema1(),
        variant_key: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 64)
            .nullable(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zSemanticTextProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        element: z.enum([
            'p',
            'h1',
            'h2',
            'h3',
            'h4',
            'h5',
            'h6',
            'div',
            'span',
            'lead',
            'legend',
            'label',
            'small',
        ]),
        ...createValidatorShape20(),
        format: z.enum(['plain', 'html']),
        ...createValidatorShape27(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideAccordion = z
    .object({
        props: zAccordionProps,
        type: z.literal('Accordion'),
    })
    .strict();

export const zSlideAccordionItem = z
    .object({
        props: zAccordionItemProps,
        type: z.literal('AccordionItem'),
    })
    .strict();

export const zSlideAlert = z
    .object({
        props: zAlertProps,
        type: z.literal('Alert'),
    })
    .strict();

export const zSlideAudio = z
    .object({
        props: zAudioProps,
        type: z.literal('Audio'),
    })
    .strict();

export const zSlideBadge = z
    .object({
        props: zBadgeProps,
        type: z.literal('Badge'),
    })
    .strict();

export const zSlideBlockquote = z
    .object({
        props: zBootstrapProps,
        type: z.literal('Blockquote'),
    })
    .strict();

export const zSlideBreadcrumb = z
    .object({
        props: zBreadcrumbProps,
        type: z.literal('Breadcrumb'),
    })
    .strict();

export const zSlideBreadcrumbItem = z
    .object({
        props: zBreadcrumbItemProps,
        type: z.literal('BreadcrumbItem'),
    })
    .strict();

export const zSlideButton = z
    .object({
        props: zButtonProps,
        type: z.literal('Button'),
    })
    .strict();

export const zSlideButtonGroup = z
    .object({
        props: zButtonGroupProps,
        type: z.literal('ButtonGroup'),
    })
    .strict();

export const zSlideCalloutProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape8(),
        ...createValidatorShape15(),
        hideAfterSeconds: z.number().gte(0).lte(120),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape0(),
        ...createValidatorShape24(),
        showAfterSeconds: z.number().gte(0).lte(120),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        variant: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'danger']).nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideCallout = z
    .object({
        props: zSlideCalloutProps,
        type: z.literal('Callout'),
    })
    .strict();

export const zSlideCard = z
    .object({
        props: zBootstrapProps,
        type: z.literal('Card'),
    })
    .strict();

export const zSlideCardBody = z
    .object({
        props: zBootstrapProps,
        type: z.literal('CardBody'),
    })
    .strict();

export const zSlideCardFooter = z
    .object({
        props: zBootstrapProps,
        type: z.literal('CardFooter'),
    })
    .strict();

export const zSlideCardGroup = z
    .object({
        props: zBootstrapProps,
        type: z.literal('CardGroup'),
    })
    .strict();

export const zSlideCardHeader = z
    .object({
        props: zBootstrapProps,
        type: z.literal('CardHeader'),
    })
    .strict();

export const zSlideCardImage = z
    .object({
        props: zCardImageProps,
        type: z.literal('CardImage'),
    })
    .strict();

export const zSlideCardImageOverlay = z
    .object({
        props: zBootstrapProps,
        type: z.literal('CardImageOverlay'),
    })
    .strict();

export const zSlideCardLink = z
    .object({
        props: zCardLinkProps,
        type: z.literal('CardLink'),
    })
    .strict();

export const zSlideCardSubtitle = z
    .object({
        props: zCardSubtitleProps,
        type: z.literal('CardSubtitle'),
    })
    .strict();

export const zSlideCardText = z
    .object({
        props: zRichTextProps,
        type: z.literal('CardText'),
    })
    .strict();

export const zSlideCardTitle = z
    .object({
        props: zCardTitleProps,
        type: z.literal('CardTitle'),
    })
    .strict();

export const zSlideCarousel = z
    .object({
        props: zCarouselProps,
        type: z.literal('Carousel'),
    })
    .strict();

export const zSlideCarouselItem = z
    .object({
        props: zCarouselItemProps,
        type: z.literal('CarouselItem'),
    })
    .strict();

export const zSlideCite = z
    .object({
        props: zBootstrapProps,
        type: z.literal('Cite'),
    })
    .strict();

export const zSlideCloseButton = z
    .object({
        props: zCloseButtonProps,
        type: z.literal('CloseButton'),
    })
    .strict();

export const zSlideColumnProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        extraExtraLargeOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        extraExtraLargeOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        extraExtraLargeWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        extraExtraLargeWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        extraLargeOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        extraLargeOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        extraLargeWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        extraLargeWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        ...createValidatorShape13(),
        largeOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        largeOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        largeWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        largeWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        ...createValidatorShape5(),
        mediumOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        mediumOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        mediumWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        mediumWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        ...createValidatorShape17(),
        mobileOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        mobileOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(-1)
            .lte(6)
            .nullish(),
        mobileWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12),
        mobileWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        objectPosition: z.enum(['center', 'top', 'bottom', 'left', 'right']).nullish(),
        offset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        opacity: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(100)
            .nullish(),
        order: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        ...createValidatorShape18(),
        ...createValidatorShape7(),
        parentId: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape24(),
        smallOffset: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(11)
            .nullish(),
        smallOrder: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        smallWidth: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .nullish(),
        smallWidthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        verticalAlign: z.enum(['baseline', 'top', 'middle', 'bottom']).nullish(),
        width: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(1).lte(12),
        widthMode: z.enum(['fixed', 'equal', 'auto']).nullish(),
        widthValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
    })
    .strict();

export const zSlideColumn = z
    .object({
        props: zSlideColumnProps,
        type: z.literal('Column'),
    })
    .strict();

export const zSlideContainer = z
    .object({
        props: zContainerProps,
        type: z.literal('Container'),
    })
    .strict();

export const zSlideContentList = z
    .object({
        props: zContentListProps,
        type: z.literal('ContentList'),
    })
    .strict();

export const zSlideContentListItem = z
    .object({
        props: zBootstrapProps,
        type: z.literal('ContentListItem'),
    })
    .strict();

export const zSlideCursorComponentAnchor = z
    .object({
        componentId: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        kind: z.literal('component'),
    })
    .strict();

export const zSlideCursorRecordAnchor = z
    .object({
        anchor: z.enum([
            'email-row',
            'email-body',
            'conversation-row',
            'conversation-body',
            'contact-row',
            'contact-detail',
            'browser-page',
        ]),
        kind: z.literal('simulator'),
        recordId: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 1000),
    })
    .strict();

export const zSlideCursorScreenAnchor = z
    .object({
        anchor: z.enum(['screen', 'home-control']),
        kind: z.literal('simulator'),
    })
    .strict();

export const zSlideCursorAnchor = z.union([
    zSlideCursorComponentAnchor,
    zSlideCursorScreenAnchor,
    zSlideCursorRecordAnchor,
]);

export const zSlideCursorEvent = z
    .object({
        atMs: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(120000),
        click: z.boolean(),
        color: z
            .string()
            .refine((value) => Array.from(value).length === 7)
            .check(patternCheck(String.raw`^#[0-9a-fA-F]{6}(?![\s\S])`)),
        command: z.literal('cursor'),
        durationMs: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(100)
            .lte(120000),
        from: zSlideCursorAnchor,
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        rotationDegrees: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(-180)
            .lte(180),
        to: zSlideCursorAnchor,
    })
    .strict();

export const zSlideDescriptionDetails = z
    .object({
        props: zBootstrapProps,
        type: z.literal('DescriptionDetails'),
    })
    .strict();

export const zSlideDescriptionList = z
    .object({
        props: zBootstrapProps,
        type: z.literal('DescriptionList'),
    })
    .strict();

export const zSlideDescriptionTerm = z
    .object({
        props: zBootstrapProps,
        type: z.literal('DescriptionTerm'),
    })
    .strict();

export const zSlideDivider = z
    .object({
        props: zDividerProps,
        type: z.literal('Divider'),
    })
    .strict();

export const zSlideDropdown = z
    .object({
        props: zDropdownProps,
        type: z.literal('Dropdown'),
    })
    .strict();

export const zSlideDropdownDivider = z
    .object({
        props: zBootstrapProps,
        type: z.literal('DropdownDivider'),
    })
    .strict();

export const zSlideDropdownHeader = z
    .object({
        props: zRichTextProps,
        type: z.literal('DropdownHeader'),
    })
    .strict();

export const zSlideDropdownItem = z
    .object({
        props: zDropdownItemProps,
        type: z.literal('DropdownItem'),
    })
    .strict();

export const zSlideEmbed = z
    .object({
        props: zEmbedProps,
        type: z.literal('Embed'),
    })
    .strict();

export const zSlideFigcaption = z
    .object({
        props: zBootstrapProps,
        type: z.literal('Figcaption'),
    })
    .strict();

export const zSlideFigure = z
    .object({
        props: zBootstrapProps,
        type: z.literal('Figure'),
    })
    .strict();

export const zSlideFormControl = z
    .object({
        props: zPracticeInputProps,
        type: z.literal('FormControl'),
    })
    .strict();

export const zSlideFormLabel = z
    .object({
        props: zFormLabelProps,
        type: z.literal('FormLabel'),
    })
    .strict();

export const zSlideFormRange = z
    .object({
        props: zPracticeRangeProps,
        type: z.literal('FormRange'),
    })
    .strict();

export const zSlideFormSelect = z
    .object({
        props: zPracticeSelectProps,
        type: z.literal('FormSelect'),
    })
    .strict();

export const zSlideGroup = z
    .object({
        props: zGroupProps,
        type: z.literal('Group'),
    })
    .strict();

export const zSlideHeadingProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        level: z
            .union([
                z.literal(1),
                z.literal(2),
                z.literal(3),
                z.literal(4),
                z.literal(5),
                z.literal(6),
            ])
            .nullish(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideHeading = z
    .object({
        props: zSlideHeadingProps,
        type: z.literal('Heading'),
    })
    .strict();

export const zSlideImageProps = z
    .object({
        alignSelf: z.enum(['auto', 'start', 'end', 'center', 'baseline', 'stretch']).nullish(),
        alignment: z.enum(['start', 'center', 'end']),
        ...createValidatorShape67(),
        ...createValidatorShape11(),
        caption: z.string().refine((value) => Array.from(value).length <= 2000),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape1(),
        objectFit: z.enum(['contain', 'cover', 'fill', 'scale-down', 'none']).nullish(),
        ...createValidatorShape3(),
        rounded: z.enum(['0', '1', '2', '3', '4', '5', 'circle', 'pill']).nullish(),
        roundedCircle: z.boolean().nullish(),
        shadow: z.enum(['none', 'sm', 'normal', 'lg']).nullish(),
        size: z.enum(['small', 'medium', 'large', 'full']),
        src: z.string().refine((value) => Array.from(value).length <= 2048),
        ...createValidatorShape12(),
        thumbnail: z.boolean().nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideImage = z
    .object({
        props: zSlideImageProps,
        type: z.literal('Image'),
    })
    .strict();

export const zSlideIndicator = z
    .object({
        props: zBadgeProps,
        type: z.literal('Indicator'),
    })
    .strict();

export const zSlideInputGroup = z
    .object({
        props: zInputGroupProps,
        type: z.literal('InputGroup'),
    })
    .strict();

export const zSlideInputGroupText = z
    .object({
        props: zRichTextProps,
        type: z.literal('InputGroupText'),
    })
    .strict();

export const zSlideListGroup = z
    .object({
        props: zListGroupProps,
        type: z.literal('ListGroup'),
    })
    .strict();

export const zSlideListGroupItem = z
    .object({
        props: zListGroupItemProps,
        type: z.literal('ListGroupItem'),
    })
    .strict();

export const zSlideModal = z
    .object({
        props: zModalProps,
        type: z.literal('Modal'),
    })
    .strict();

export const zSlideNarration = z
    .object({
        enabled: z.boolean(),
        voice: z.string().refine((value) => Array.from(value).length <= 1000),
    })
    .strict();

export const zSlideNav = z
    .object({
        props: zNavigationProps,
        type: z.literal('Nav'),
    })
    .strict();

export const zSlideNavLink = z
    .object({
        props: zNavigationLinkProps,
        type: z.literal('NavLink'),
    })
    .strict();

export const zSlideNavbar = z
    .object({
        props: zNavbarProps,
        type: z.literal('Navbar'),
    })
    .strict();

export const zSlideNavbarBrand = z
    .object({
        props: zNavigationLinkProps,
        type: z.literal('NavbarBrand'),
    })
    .strict();

export const zSlideNavbarCollapse = z
    .object({
        props: zBootstrapProps,
        type: z.literal('NavbarCollapse'),
    })
    .strict();

export const zSlideNavbarToggle = z
    .object({
        props: zBootstrapProps,
        type: z.literal('NavbarToggle'),
    })
    .strict();

export const zSlideOffcanvas = z
    .object({
        props: zOffcanvasProps,
        type: z.literal('Offcanvas'),
    })
    .strict();

export const zSlidePagination = z
    .object({
        props: zPaginationProps,
        type: z.literal('Pagination'),
    })
    .strict();

export const zSlidePaginationItem = z
    .object({
        props: zPaginationItemProps,
        type: z.literal('PaginationItem'),
    })
    .strict();

export const zSlidePlaceholder = z
    .object({
        props: zPlaceholderProps,
        type: z.literal('Placeholder'),
    })
    .strict();

export const zSlidePlaceholderButton = z
    .object({
        props: zPlaceholderButtonProps,
        type: z.literal('PlaceholderButton'),
    })
    .strict();

export const zSlidePopover = z
    .object({
        props: zPopoverProps,
        type: z.literal('Popover'),
    })
    .strict();

export const zSlidePracticeCheck = z
    .object({
        props: zPracticeCheckProps,
        type: z.literal('PracticeCheck'),
    })
    .strict();

export const zSlidePracticeInput = z
    .object({
        props: zPracticeInputProps,
        type: z.literal('PracticeInput'),
    })
    .strict();

export const zSlidePracticeRange = z
    .object({
        props: zPracticeRangeProps,
        type: z.literal('PracticeRange'),
    })
    .strict();

export const zSlidePracticeSelect = z
    .object({
        props: zPracticeSelectProps,
        type: z.literal('PracticeSelect'),
    })
    .strict();

export const zSlideProgress = z
    .object({
        props: zProgressProps,
        type: z.literal('Progress'),
    })
    .strict();

export const zSlideProgressGroup = z
    .object({
        props: zBootstrapProps,
        type: z.literal('ProgressGroup'),
    })
    .strict();

export const zSlideRatio = z
    .object({
        props: zRatioProps,
        type: z.literal('Ratio'),
    })
    .strict();

export const zSlideReveal = z
    .object({
        props: zRevealProps,
        type: z.literal('Reveal'),
    })
    .strict();

export const zSlideRootContainer = z
    .object({
        background: z
            .enum([
                'primary',
                'secondary',
                'success',
                'info',
                'warning',
                'danger',
                'light',
                'dark',
                'body',
                'transparent',
            ])
            .optional()
            .default('transparent'),
        fluid: z
            .union([z.boolean(), z.enum(['sm', 'md', 'lg', 'xl', 'xxl'])])
            .optional()
            .default(true),
        padding: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .optional()
            .default(3),
    })
    .strict();

export const zSlideRowProps = z
    .object({
        alignSelf: z.enum(['auto', 'start', 'end', 'center', 'baseline', 'stretch']).nullish(),
        alignment: z.enum(['start', 'center', 'end', 'stretch']),
        ariaLabel: z
            .string()
            .refine((value) => Array.from(value).length <= 1000)
            .nullish(),
        ...createValidatorShape11(),
        colorMode: z.enum(['light', 'dark']).nullish(),
        columns: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        columnsLg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        columnsMd: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        columnsSm: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        columnsXl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        columnsXxl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(6)
            .nullish(),
        cssClasses: z
            .string()
            .refine((value) => Array.from(value).length <= 1024)
            .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
            .nullish(),
        ...createValidatorShape8(),
        ...createValidatorShape20(),
        gap: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0).lte(5),
        gutterXLg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterXMd: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterXSm: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterXXl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterXXxl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterYLg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterYMd: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterYSm: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterYXl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gutterYXxl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        heightValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
        horizontalGap: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        justify: z.enum(['start', 'center', 'end', 'between', 'around', 'evenly']).nullish(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        verticalAlign: z.enum(['baseline', 'top', 'middle', 'bottom']).nullish(),
        verticalGap: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        widthValue: z.enum(['auto', '25', '50', '75', '100']).nullish(),
        wrap: z.boolean().nullish(),
    })
    .strict();

export const zSlideRow = z
    .object({
        props: zSlideRowProps,
        type: z.literal('Row'),
    })
    .strict();

export const zSlideSimulatorRecordTarget = z
    .object({
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 1000),
        kind: z.enum(['conversation', 'email', 'contact', 'call', 'photo', 'vault-entry']),
    })
    .strict();

export const zSlideSimulatorVaultFolderTarget = z
    .object({
        folder: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 1000)
            .nullable(),
        kind: z.literal('vault-folder'),
    })
    .strict();

export const zSlideSimulatorDestinationTarget = structuralInputSchema(
    componentSchema(schemas, 'SlideSimulatorDestinationTarget'),
    schemas
)
    .pipe(
        z.discriminatedUnion('kind', [
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('call') }),
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('contact') }),
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('conversation') }),
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('email') }),
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('photo') }),
            zSlideSimulatorRecordTarget.safeExtend({ kind: z.literal('vault-entry') }),
            zSlideSimulatorVaultFolderTarget,
        ])
    )
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(
                componentSchema(schemas, 'SlideSimulatorDestinationTarget'),
                value,
                schemas,
                []
            ),
            context
        )
    );

export const zSlideSimulatorDestination = z
    .object({
        app: z.enum(['home', 'phone', 'messages', 'email', 'internet']),
        screen: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 1000),
        target: zSlideSimulatorDestinationTarget.optional(),
    })
    .strict();

export const zSlideNavigateEvent = z
    .object({
        atMs: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(120000),
        command: z.literal('navigate'),
        destination: zSlideSimulatorDestination,
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
    })
    .strict();

export const zSlideTabContent = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TabContent'),
    })
    .strict();

export const zSlideTableBody = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TableBody'),
    })
    .strict();

export const zSlideTableCaption = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TableCaption'),
    })
    .strict();

export const zSlideTableFoot = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TableFoot'),
    })
    .strict();

export const zSlideTableHead = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TableHead'),
    })
    .strict();

export const zSlideTableRow = z
    .object({
        props: zBootstrapProps,
        type: z.literal('TableRow'),
    })
    .strict();

export const zSlideText = z
    .object({
        props: zSemanticTextProps,
        type: z.literal('Text'),
    })
    .strict();

export const zSlideTextProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        text: z.string().refine((value) => Array.from(value).length <= 32000),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideParagraph = z
    .object({
        props: zSlideTextProps,
        type: z.literal('Paragraph'),
    })
    .strict();

export const zSlideTimelineEvent = structuralInputSchema(
    componentSchema(schemas, 'SlideTimelineEvent'),
    schemas
)
    .pipe(z.discriminatedUnion('command', [zSlideNavigateEvent, zSlideCursorEvent]))
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(componentSchema(schemas, 'SlideTimelineEvent'), value, schemas, []),
            context
        )
    );

export const zLessonSlide = z
    .object({
        body: z.string().refine((value) => Array.from(value).length <= 32000),
        durationMs: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1000)
            .lte(120000),
        events: z.array(zSlideTimelineEvent).max(30),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        note: z.string().refine((value) => Array.from(value).length <= 32000),
        title: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200),
        transition: z.enum(['none', 'fade', 'slide', 'zoom']),
    })
    .strict();

export const zSlideLesson = z
    .object({
        format: z.literal('deliveryplus-slides-v3'),
        slides: z.array(zLessonSlide).min(1).max(100),
    })
    .strict();

export const zSpinnerProps = z
    .object({
        ...createValidatorShape25(),
        animation: z.enum(['border', 'grow']).optional().default('border'),
        ...createValidatorShape10(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        label: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default('Loading...'),
        ...createValidatorShape0(),
        ...createValidatorShape24(),
        size: z.literal('sm').nullish(),
        spacing: z.enum(['compact', 'normal', 'relaxed']).nullish(),
        ...createValidatorShape12(),
        variant: createValidatorSchema21(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideSpinner = z
    .object({
        props: zSpinnerProps,
        type: z.literal('Spinner'),
    })
    .strict();

export const zStackProps = z
    .object({
        align: z.enum(['start', 'center', 'end', 'stretch']).optional().default('stretch'),
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        direction: z.enum(['horizontal', 'vertical']).optional().default('vertical'),
        directionLg: z.enum(['horizontal', 'vertical']).nullish(),
        directionMd: z.enum(['horizontal', 'vertical']).nullish(),
        directionSm: z.enum(['horizontal', 'vertical']).nullish(),
        directionXl: z.enum(['horizontal', 'vertical']).nullish(),
        directionXxl: z.enum(['horizontal', 'vertical']).nullish(),
        ...createValidatorShape8(),
        ...createValidatorShape20(),
        gap: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .optional()
            .default(3),
        gapLg: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gapMd: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gapSm: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gapXl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        gapXxl: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(5)
            .nullish(),
        ...createValidatorShape27(),
        justify: z
            .enum(['start', 'center', 'end', 'between', 'around', 'evenly'])
            .optional()
            .default('start'),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
        wrap: z.boolean().optional().default(true),
    })
    .strict();

export const zSlideStack = z
    .object({
        props: zStackProps,
        type: z.literal('Stack'),
    })
    .strict();

export const zStaffCourseReference = z
    .object({
        content_id: createValidatorSchema1(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        release_id: createValidatorSchema1(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffCourseStep = z
    .object({
        completion_mode: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 16)
            .regex(
                new RegExp(
                    [
                        String.fromCharCode(
                            40,
                            63,
                            58,
                            91,
                            94,
                            92,
                            115,
                            92,
                            120,
                            49,
                            99,
                            45,
                            92,
                            120,
                            49,
                            102,
                            92,
                            120,
                            56,
                            53,
                            93,
                            124,
                            92,
                            117,
                            102,
                            101,
                            102,
                            102,
                            41
                        ),
                    ].join(''),
                    'u'
                )
            ),
        content: zStaffCourseReference,
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        name: createValidatorSchema9(),
        order: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(32767),
        required: z.boolean(),
        step_id: createValidatorSchema1(),
        step_type: z.enum([
            'lesson',
            'baseline_test',
            'practice_scenario',
            'final_test',
            'baseline_sim',
            'post_sim',
        ]),
    })
    .strict();

export const zStaffCourseDraft = z
    .object({
        baseline_scenario: zStaffCourseStep.nullish(),
        ...createValidatorShape36(),
        ...createValidatorShape58(),
        kind: z.literal('course'),
        ...createValidatorShape62(),
        steps: z.array(zStaffCourseStep).max(1000),
        version: z.string().refine((value) => Array.from(value).length <= 10),
    })
    .strict();

export const zStaffCourseWithdrawCommand = z
    .object({
        body: zEmptyContentRequest,
        kind: z.literal('course_withdraw'),
        release_id: createValidatorSchema1(),
    })
    .strict();

export const zStaffLessonTime = createValidatorSchema29();

export const zStaffContentEntry = z
    .object({
        category: z.string().refine((value) => Array.from(value).length <= 6598),
        kind: z.enum(['scenario', 'lesson', 'course', 'template']),
        record_id: createValidatorSchema1(),
        record_type: z.enum(['draft', 'release']),
        status: z.enum([
            'Draft',
            'Publication pending',
            'Withdrawal pending',
            'Publication recorded',
            'Published',
            'Withdrawn',
        ]),
        title: z.string().refine((value) => Array.from(value).length <= 400),
        updated_at: zStaffLessonTime,
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647)
            .nullable(),
    })
    .strict();

export const zStaffContentPage = z
    .object({
        items: z.array(zStaffContentEntry).max(100),
        page: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0),
        pageSize: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(100),
        total: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0),
    })
    .strict();

export const zStaffCourseDependency = z
    .object({
        categories: createValidatorSchema18(),
        content: zStaffCourseReference,
        name: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200),
        published_at: zStaffLessonTime,
        step_type: z.enum([
            'lesson',
            'baseline_test',
            'practice_scenario',
            'final_test',
            'baseline_sim',
            'post_sim',
        ]),
        withdrawn_at: zStaffLessonTime.nullable(),
    })
    .strict();

export const zStaffCourseEntry = z
    .object({
        ...createValidatorShape36(),
        companies_relation_status: zRelationStatus.nullish(),
        ...createValidatorShape52(),
        lessons_relation_status: zRelationStatus.nullish(),
        name: createValidatorSchema9(),
        ...createValidatorShape30(),
        step_count: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(1000),
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffCourseCollection = z
    .object({
        items: z.array(zStaffCourseEntry).max(100),
        links: zCollectionLinks,
        ...createValidatorShape34(),
        ...createValidatorShape63(),
    })
    .strict();

export const zStaffCoursePreview = z
    .object({
        baseline_scenario: zStaffCourseStep.nullish(),
        ...createValidatorShape36(),
        ...createValidatorShape52(),
        final_scenario: zStaffCourseStep.nullish(),
        name: createValidatorSchema9(),
        ...createValidatorShape30(),
        steps: z.array(zStaffCourseStep).max(1000),
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffCoursePublish: z.ZodType<import('./types.gen.js').StaffCoursePublish> = z
    .object({
        baseline_scenario: zStaffCourseStep.nullish(),
        ...createValidatorShape36(),
        ...createValidatorShape58(),
        name: createValidatorSchema9(),
        ...createValidatorShape30(),
        steps: z.array(zStaffCourseStep).min(1).max(1000),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffCoursePublishCommand = z
    .object({
        body: zStaffCoursePublish,
        kind: z.literal('course_publish'),
    })
    .strict();

export const zStaffLessonPublicationEntry = z
    .object({
        ...createValidatorShape32(),
        courses_relation_status: zRelationStatus.nullish(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        ...createValidatorShape37(),
        ...createValidatorShape30(),
        scenarios_relation_status: zRelationStatus.nullish(),
        title: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffLessonPublicationPage = z
    .object({
        items: z.array(zStaffLessonPublicationEntry).max(100),
        ...createValidatorShape34(),
        total: z.number().refine(Number.isInteger, { message: 'Expected integer' }).gte(0),
    })
    .strict();

export const zStaffLessonWithdrawCommand = z
    .object({
        body: zEmptyContentRequest,
        kind: z.literal('lesson_withdraw'),
        release_id: createValidatorSchema1(),
    })
    .strict();

export const zStaffScenarioDraft = z
    .object({
        ...createValidatorShape35(),
        difficulty: z.string().refine((value) => Array.from(value).length <= 5),
        kind: z.literal('scenario'),
        scenario_id: createValidatorSchema1(),
        slug: z.string().refine((value) => Array.from(value).length <= 50),
        source_release_id: createValidatorSchema15(),
        title: z.string().refine((value) => Array.from(value).length <= 200),
        tree_spec_json_text: z.string().refine((value) => Array.from(value).length <= 4000000),
        version: z.string().refine((value) => Array.from(value).length <= 10),
    })
    .strict();

export const zStaffScenarioPreview = z
    .object({
        ...createValidatorShape35(),
        difficulty: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(32767),
        ...createValidatorShape60(),
        ...createValidatorShape30(),
        ...createValidatorShape40(),
        tree_spec: zJsonObjectOutput,
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffScenarioPublishInput = z
    .object({
        ...createValidatorShape35(),
        difficulty: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(32767),
        ...createValidatorShape30(),
        ...createValidatorShape40(),
        tree_spec: zJsonObjectInput,
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffScenarioPublishOutput = z
    .object({
        ...createValidatorShape35(),
        difficulty: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(32767),
        ...createValidatorShape30(),
        ...createValidatorShape40(),
        tree_spec: zJsonObjectOutput,
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffScenarioPublishCommandInput = z
    .object({
        body: zStaffScenarioPublishInput,
        kind: z.literal('scenario_publish'),
    })
    .strict();

export const zStaffScenarioPublishCommandOutput = z
    .object({
        body: zStaffScenarioPublishOutput,
        kind: z.literal('scenario_publish'),
    })
    .strict();

export const zStaffScenarioWithdrawCommand = z
    .object({
        body: zEmptyContentRequest,
        kind: z.literal('scenario_withdraw'),
        release_id: createValidatorSchema1(),
    })
    .strict();

export const zStaffSimulatorBrowserInput = z
    .object({
        domain_display: z.string().refine((value) => Array.from(value).length <= 255),
        form_fields: z.array(zJsonObjectInput).max(100),
        ...createValidatorShape74(),
    })
    .strict();

export const zStaffSimulatorBrowserOutput = z
    .object({
        domain_display: z.string().refine((value) => Array.from(value).length <= 255),
        form_fields: z.array(zJsonObjectOutput).max(100),
        ...createValidatorShape74(),
    })
    .strict();

export const zStaffSimulatorConfiguration = z
    .object({
        device_contract: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        schema_version: z.literal(1),
    })
    .strict();

export const zStaffSimulatorDraft = z
    .object({
        content_json_text: z.string().refine((value) => Array.from(value).length <= 4000000),
        kind: z.literal('template'),
        ...createValidatorShape62(),
        template_id: createValidatorSchema1(),
    })
    .strict();

export const zStaffSimulatorReference = z
    .object({
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        ...createValidatorShape38(),
    })
    .strict();

export const zStaffSimulatorWithdrawCommand = z
    .object({
        body: zEmptyContentRequest,
        kind: z.literal('template_withdraw'),
        release_id: createValidatorSchema1(),
    })
    .strict();

export const zStaffTopicDraft = z
    .object({
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        editor_id: createValidatorSchema1(),
        identity: z.string().refine((value) => Array.from(value).length <= 36),
        key: z.string().refine((value) => Array.from(value).length <= 64),
        name: z.string().refine((value) => Array.from(value).length <= 120),
    })
    .strict();

export const zTabContainerProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultActiveKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default('home'),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTabContainer = z
    .object({
        props: zTabContainerProps,
        type: z.literal('TabContainer'),
    })
    .strict();

export const zTabPaneProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        eventKey: z.string().refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTabPane = z
    .object({
        props: zTabPaneProps,
        type: z.literal('TabPane'),
    })
    .strict();

export const zTabProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        disabled: z.boolean().optional().default(false),
        ...createValidatorShape8(),
        eventKey: z.string().refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTab = z
    .object({
        props: zTabProps,
        type: z.literal('Tab'),
    })
    .strict();

export const zTableCellProps = z
    .object({
        ...createValidatorShape9(),
        colSpan: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .optional()
            .default(1),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape66(),
        ...createValidatorShape29(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTableCell = z
    .object({
        props: zTableCellProps,
        type: z.literal('TableCell'),
    })
    .strict();

export const zTableHeaderProps = z
    .object({
        ...createValidatorShape9(),
        colSpan: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(12)
            .optional()
            .default(1),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape66(),
        scope: z.enum(['col', 'row', 'colgroup', 'rowgroup']).optional().default('col'),
        ...createValidatorShape29(),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTableHeader = z
    .object({
        props: zTableHeaderProps,
        type: z.literal('TableHeader'),
    })
    .strict();

export const zTableProps = z
    .object({
        ...createValidatorShape9(),
        bordered: z.boolean().optional().default(false),
        borderless: z.boolean().nullish(),
        captionTop: z.boolean().nullish(),
        colorMode: z.enum(['light', 'dark']).nullish(),
        compact: z.boolean().nullish(),
        cssClasses: z
            .string()
            .refine((value) => Array.from(value).length <= 1024)
            .check(patternCheck(String.raw`^[a-zA-Z0-9_ :.-]*$`))
            .nullish(),
        ...createValidatorShape8(),
        ...createValidatorShape15(),
        hover: z.boolean().optional().default(false),
        id: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 100),
        ...createValidatorShape0(),
        responsive: z.boolean().optional().default(true),
        responsiveBreakpoint: z.enum(['sm', 'md', 'lg', 'xl', 'xxl']).nullish(),
        ...createValidatorShape22(),
        striped: z.boolean().optional().default(false),
        stripedColumns: z.boolean().nullish(),
        ...createValidatorShape12(),
        variant: createValidatorSchema14(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTable = z
    .object({
        props: zTableProps,
        type: z.literal('Table'),
    })
    .strict();

export const zBootstrapBlock = z.union([
    zSlideCloseButton,
    zSlidePlaceholder,
    zSlidePlaceholderButton,
    zSlideSpinner,
    zSlideFormLabel,
    zSlideTabContainer,
    zSlideTabContent,
    zSlideTabPane,
    zSlideNavbar,
    zSlideNavbarBrand,
    zSlideNavbarToggle,
    zSlideNavbarCollapse,
    zSlideNav,
    zSlideNavLink,
    zSlidePagination,
    zSlidePaginationItem,
    zSlideInputGroup,
    zSlideInputGroupText,
    zSlideProgressGroup,
    zSlideDropdownDivider,
    zSlideDropdownHeader,
    zSlideStack,
    zSlideDivider,
    zSlideAlert,
    zSlideContentList,
    zSlideContentListItem,
    zSlideDescriptionList,
    zSlideDescriptionTerm,
    zSlideDescriptionDetails,
    zSlideContainer,
    zSlideText,
    zSlideFigure,
    zSlideBlockquote,
    zSlideFigcaption,
    zSlideCite,
    zSlideTable,
    zSlideTableHead,
    zSlideTableBody,
    zSlideTableFoot,
    zSlideTableRow,
    zSlideTableHeader,
    zSlideTableCell,
    zSlideTableCaption,
    zSlideIndicator,
    zSlideBadge,
    zSlideListGroup,
    zSlideListGroupItem,
    zSlideCard,
    zSlideCardHeader,
    zSlideCardBody,
    zSlideCardFooter,
    zSlideCardTitle,
    zSlideCardSubtitle,
    zSlideCardText,
    zSlideCardLink,
    zSlideCardImage,
    zSlideCardImageOverlay,
    zSlideCardGroup,
]);

export const zTabsProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        defaultActiveKey: z
            .string()
            .refine((value) => Array.from(value).length <= 200)
            .optional()
            .default(''),
        ...createValidatorShape8(),
        fill: z.boolean().optional().default(false),
        ...createValidatorShape13(),
        justify: z.boolean().optional().default(false),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        ...createValidatorShape12(),
        variant: z.enum(['tabs', 'pills', 'underline']).optional().default('tabs'),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTabs = z
    .object({
        props: zTabsProps,
        type: z.literal('Tabs'),
    })
    .strict();

export const zTemplateText = z
    .string()
    .refine((value) => Array.from(value).length >= 1)
    .refine((value) => Array.from(value).length <= 64);

export const zTemplateWeight = z
    .number()
    .refine(Number.isInteger, { message: 'Expected integer' })
    .gte(0)
    .lte(2147483647);

export const zStaffSimulatorVariantInput = z
    .object({
        content_json: zJsonObjectInput,
        ...createValidatorShape56(),
    })
    .strict();

export const zStaffSimulatorVariantOutput = z
    .object({
        content_json: zJsonObjectOutput,
        ...createValidatorShape56(),
    })
    .strict();

export const zToastProps = z
    .object({
        ...createValidatorShape21(),
        autohide: z.boolean().optional().default(false),
        ...createValidatorShape11(),
        ...createValidatorShape28(),
        defaultOpen: z.boolean().optional().default(true),
        delay: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(120000)
            .optional()
            .default(5000),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        ...createValidatorShape22(),
        subtitle: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .nullish(),
        ...createValidatorShape12(),
        title: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideToast = z
    .object({
        props: zToastProps,
        type: z.literal('Toast'),
    })
    .strict();

export const zTooltipProps = z
    .object({
        ...createValidatorShape9(),
        ...createValidatorShape28(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape0(),
        placement: z.enum(['top', 'bottom', 'start', 'end']).optional().default('top'),
        ...createValidatorShape22(),
        text: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        triggerText: z
            .string()
            .refine((value) => Array.from(value).length <= 2000)
            .nullish(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideTooltip = z
    .object({
        props: zTooltipProps,
        type: z.literal('Tooltip'),
    })
    .strict();

export const zVideoProps = z
    .object({
        ...createValidatorShape21(),
        autoPlay: z.boolean().optional().default(false),
        ...createValidatorShape11(),
        ...createValidatorShape49(),
        ...createValidatorShape8(),
        ...createValidatorShape13(),
        ...createValidatorShape75(),
        ...createValidatorShape2(),
        muted: z.boolean().optional().default(false),
        ...createValidatorShape3(),
        poster: z
            .string()
            .refine((value) => Array.from(value).length <= 2048)
            .optional()
            .default(''),
        ...createValidatorShape22(),
        src: z
            .string()
            .refine((value) => Array.from(value).length <= 2048)
            .optional()
            .default(''),
        ...createValidatorShape12(),
        ...createValidatorShape26(),
    })
    .strict();

export const zSlideVideo = z
    .object({
        props: zVideoProps,
        type: z.literal('Video'),
    })
    .strict();

export const zInteractionBlock = z.union([
    zSlideFormControl,
    zSlideFormSelect,
    zSlideFormRange,
    zSlideGroup,
    zSlideRatio,
    zSlideAccordion,
    zSlideAccordionItem,
    zSlideTabs,
    zSlideTab,
    zSlideButton,
    zSlideButtonGroup,
    zSlideReveal,
    zSlideTooltip,
    zSlidePopover,
    zSlideCarousel,
    zSlideCarouselItem,
    zSlideProgress,
    zSlideModal,
    zSlideOffcanvas,
    zSlideDropdown,
    zSlideToast,
    zSlidePracticeInput,
    zSlidePracticeSelect,
    zSlidePracticeCheck,
    zSlidePracticeRange,
    zSlideBreadcrumb,
    zSlideBreadcrumbItem,
    zSlideVideo,
    zSlideAudio,
    zSlideEmbed,
    zSlideDropdownItem,
]);

export const zWireIntIdOutput = createValidatorSchema3();

export const zCategoryRecord = z
    .object({
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        id: zWireIntIdOutput,
        ...createValidatorShape50(),
    })
    .strict();

export const zCategoryPage = z
    .object({
        items: z.array(zCategoryRecord).max(100),
        links: zCollectionLinks,
        ...createValidatorShape34(),
        total: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(9007199254740991),
    })
    .strict();

export const zLessonSimulatorWorkspaceTemplateSource = z
    .object({
        key: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 64),
        kind: z.literal('workspace-template'),
        name: z.string().refine((value) => Array.from(value).length <= 200),
        template_id: zWireIntIdOutput,
        tenant_id: createValidatorSchema1(),
        updated_on: z.iso
            .datetime({ offset: true, local: true })
            .check(
                patternCheck(
                    String.raw`^(?:[1-9]\d{3}|0[1-9]\d{2}|00[1-9]\d|000[1-9])-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,6})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)(?![\s\S])`
                )
            ),
    })
    .strict();

export const zLessonSimulatorSource = structuralInputSchema(
    componentSchema(schemas, 'LessonSimulatorSource'),
    schemas
)
    .pipe(
        z.discriminatedUnion('kind', [
            zLessonSimulatorStaffReleaseSource,
            zLessonSimulatorStaffDraftSource,
            zLessonSimulatorWorkspaceTemplateSource,
        ])
    )
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(
                componentSchema(schemas, 'LessonSimulatorSource'),
                value,
                schemas,
                []
            ),
            context
        )
    );

export const zLessonTopicSnapshotWire = z
    .object({
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        key: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 64),
        name: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 120),
        topic_id: zWireIntIdOutput,
    })
    .strict();

export const zOutcomeRecord = z
    .object({
        color: createValidatorSchema24(),
        id: zWireIntIdOutput,
        ...createValidatorShape47(),
    })
    .strict();

export const zOutcomePage = z
    .object({
        items: z.array(zOutcomeRecord).max(100),
        links: zCollectionLinks,
        ...createValidatorShape34(),
        total: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(9007199254740991),
    })
    .strict();

export const zSlideSimulatorSnapshotInput = z
    .object({
        simulator: zJsonObjectInput,
        simulator_content: zJsonObjectInput.nullish(),
        simulator_source: zLessonSimulatorSource.nullish(),
    })
    .strict();

export const zSlideSimulatorLayoutInput = z
    .object({
        position: z.enum(['left', 'right']),
        size: z.enum(['small', 'medium', 'large']),
        snapshot: zSlideSimulatorSnapshotInput.nullish(),
        visible: z.boolean(),
    })
    .strict();

export const zPuckRootPropsInput = z
    .object({
        container: zSlideRootContainer.nullish(),
        simulator: zSlideSimulatorLayoutInput,
        title: z.string().refine((value) => Array.from(value).length <= 200),
    })
    .strict();

export const zPuckRootInput = z
    .object({
        props: zPuckRootPropsInput,
    })
    .strict();

export const zPuckSlideContentInput = z
    .object({
        content: structuralInputSchema(
            propertySchema(schemas, 'PuckSlideContent-Input', 'content'),
            schemas
        )
            .pipe(createValidatorSchema28())
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'PuckSlideContent-Input', 'content'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        root: zPuckRootInput,
    })
    .strict();

export const zLessonSlideDocumentInput = z
    .object({
        content: structuralInputSchema(
            propertySchema(schemas, 'LessonSlideDocument-Input', 'content'),
            schemas
        )
            .pipe(z.record(z.string(), zPuckSlideContentInput))
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'LessonSlideDocument-Input', 'content'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        lesson: zSlideLesson,
        narration: zSlideNarration,
        simulator: zJsonObjectInput,
        simulator_content: zJsonObjectInput.nullish(),
        simulator_source: zLessonSimulatorSource.nullish(),
        version: z.literal(3),
    })
    .strict();

export const zSlideSimulatorSnapshotOutput = z
    .object({
        ...createValidatorShape76(),
    })
    .strict();

export const zSlideSimulatorLayoutOutput = z
    .object({
        position: z.enum(['left', 'right']),
        size: z.enum(['small', 'medium', 'large']),
        snapshot: zSlideSimulatorSnapshotOutput.nullish(),
        visible: z.boolean(),
    })
    .strict();

export const zPuckRootPropsOutput = z
    .object({
        container: zSlideRootContainer.nullish(),
        simulator: zSlideSimulatorLayoutOutput,
        title: z.string().refine((value) => Array.from(value).length <= 200),
    })
    .strict();

export const zPuckRootOutput = z
    .object({
        props: zPuckRootPropsOutput,
    })
    .strict();

export const zPuckSlideContentOutput = z
    .object({
        content: structuralInputSchema(
            propertySchema(schemas, 'PuckSlideContent-Output', 'content'),
            schemas
        )
            .pipe(createValidatorSchema28())
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'PuckSlideContent-Output', 'content'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        root: zPuckRootOutput,
    })
    .strict();

export const zLessonSlideDocumentOutput = z
    .object({
        content: structuralInputSchema(
            propertySchema(schemas, 'LessonSlideDocument-Output', 'content'),
            schemas
        )
            .pipe(z.record(z.string(), zPuckSlideContentOutput))
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'LessonSlideDocument-Output', 'content'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        lesson: zSlideLesson,
        narration: zSlideNarration,
        ...createValidatorShape76(),
        version: z.literal(3),
    })
    .strict();

export const zStaffCourseReceipt = z
    .object({
        action: z.enum(['publish', 'withdraw']),
        actor_id: zWireIntIdOutput,
        course_id: createValidatorSchema1(),
        ...createValidatorShape54(),
        ...createValidatorShape39(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffLessonDraftInput = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentInput.nullish(),
        ...createValidatorShape41(),
    })
    .strict();

export const zStaffDraftSave: z.ZodType<import('./types.gen.js').StaffDraftSave> = z
    .object({
        document: structuralInputSchema(
            propertySchema(schemas, 'StaffDraftSave', 'document'),
            schemas
        )
            .pipe(
                z.discriminatedUnion('kind', [
                    zStaffLessonDraftInput,
                    zStaffCourseDraft,
                    zStaffSimulatorDraft,
                    zStaffScenarioDraft,
                ])
            )
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'StaffDraftSave', 'document'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
    })
    .strict();

export const zStaffLessonDraftOutput = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentOutput.nullish(),
        ...createValidatorShape41(),
    })
    .strict();

export const zStaffLessonPreview: z.ZodType<import('./types.gen.js').StaffLessonPreview> = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentOutput.nullish(),
        ...createValidatorShape48(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        ...createValidatorShape37(),
        ...createValidatorShape30(),
        ...createValidatorShape45(),
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffLessonPublicationReceipt = z
    .object({
        action: z.enum(['publish', 'withdraw']),
        actor_id: zWireIntIdOutput,
        ...createValidatorShape54(),
        lesson_id: createValidatorSchema1(),
        ...createValidatorShape39(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffLessonPublish: z.ZodType<import('./types.gen.js').StaffLessonPublish> = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentInput.nullish(),
        ...createValidatorShape48(),
        ...createValidatorShape37(),
        ...createValidatorShape30(),
        ...createValidatorShape45(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffLessonPublishWithTopicsInput: z.ZodType<import('./types.gen.js').StaffLessonPublishWithTopicsInput> = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentInput.nullish(),
        ...createValidatorShape48(),
        ...createValidatorShape37(),
        ...createValidatorShape30(),
        ...createValidatorShape45(),
        ...createValidatorShape65(),
    })
    .strict();

export const zStaffLessonPublishCommandInput = z
    .object({
        body: zStaffLessonPublishWithTopicsInput,
        kind: z.literal('lesson_publish'),
    })
    .strict();

export const zStaffLessonPublishWithTopicsOutput: z.ZodType<import('./types.gen.js').StaffLessonPublishWithTopicsOutput> = z
    .object({
        ...createValidatorShape32(),
        content_json: zLessonSlideDocumentOutput.nullish(),
        ...createValidatorShape48(),
        ...createValidatorShape37(),
        ...createValidatorShape30(),
        ...createValidatorShape45(),
        ...createValidatorShape65(),
    })
    .strict();

export const zStaffLessonPublishCommandOutput = z
    .object({
        body: zStaffLessonPublishWithTopicsOutput,
        kind: z.literal('lesson_publish'),
    })
    .strict();

export const zStaffLessonTopics = z
    .object({
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        lesson_id: createValidatorSchema1(),
        release_id: createValidatorSchema1(),
        ...createValidatorShape65(),
    })
    .strict();

export const zStaffScenarioReceipt = z
    .object({
        action: z.enum(['publish', 'withdraw']),
        actor_id: zWireIntIdOutput,
        ...createValidatorShape54(),
        ...createValidatorShape39(),
        scenario_id: createValidatorSchema1(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffSimulatorPreview = z
    .object({
        ...createValidatorShape44(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        ...createValidatorShape68(),
        ...createValidatorShape30(),
        ...createValidatorShape43(),
        variants: z.array(zStaffSimulatorVariantOutput).max(100),
        ...createValidatorShape42(),
    })
    .strict();

export const zStaffSimulatorPublishInput = z
    .object({
        attachment_behavior: z.string().refine((value) => Array.from(value).length <= 24),
        attachment_name: z.string().refine((value) => Array.from(value).length <= 255),
        attachment_type: z.string().refine((value) => Array.from(value).length <= 64),
        browser: zStaffSimulatorBrowserInput.nullable(),
        channel: z.enum(['email', 'sms', 'phone', 'browser']),
        content_json: zJsonObjectInput,
        description: z.string().refine((value) => Array.from(value).length <= 16000),
        device_contract: createValidatorSchema10(),
        group_members: z.array(zStaffSimulatorReference).max(100),
        key: zTemplateText,
        messages: z.array(zJsonObjectInput).max(1000),
        name: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 200),
        ...createValidatorShape30(),
        ...createValidatorShape43(),
        variants: z.array(zStaffSimulatorVariantInput).max(100),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffSimulatorPublishOutput = z
    .object({
        ...createValidatorShape44(),
        ...createValidatorShape68(),
        ...createValidatorShape30(),
        ...createValidatorShape43(),
        variants: z.array(zStaffSimulatorVariantOutput).max(100),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zStaffSimulatorPublishCommandInput = z
    .object({
        body: zStaffSimulatorPublishInput,
        kind: z.literal('template_publish'),
    })
    .strict();

export const zStaffDraftFreeze: z.ZodType<import('./types.gen.js').StaffDraftFreeze> = z
    .object({
        command: structuralInputSchema(
            propertySchema(schemas, 'StaffDraftFreeze', 'command'),
            schemas
        )
            .pipe(
                z.discriminatedUnion('kind', [
                    zStaffLessonPublishCommandInput,
                    zStaffCoursePublishCommand,
                    zStaffLessonWithdrawCommand,
                    zStaffCourseWithdrawCommand,
                    zStaffSimulatorPublishCommandInput,
                    zStaffSimulatorWithdrawCommand,
                    zStaffScenarioPublishCommandInput,
                    zStaffScenarioWithdrawCommand,
                ])
            )
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'StaffDraftFreeze', 'command'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
    })
    .strict();

export const zStaffSimulatorPublishCommandOutput = z
    .object({
        body: zStaffSimulatorPublishOutput,
        kind: z.literal('template_publish'),
    })
    .strict();

export const zStaffSimulatorReceipt = z
    .object({
        action: z.enum(['publish', 'withdraw']),
        actor_id: zWireIntIdOutput,
        ...createValidatorShape54(),
        operation_id: createValidatorSchema1(),
        ...createValidatorShape38(),
    })
    .strict();

export const zStaffDraftRecord: z.ZodType<import('./types.gen.js').StaffDraftRecord> = z
    .object({
        actor_id: zWireIntIdOutput,
        command: structuralInputSchema(
            propertySchema(schemas, 'StaffDraftRecord', 'command'),
            schemas
        )
            .pipe(
                z
                    .discriminatedUnion('kind', [
                        zStaffLessonPublishCommandOutput,
                        zStaffCoursePublishCommand,
                        zStaffLessonWithdrawCommand,
                        zStaffCourseWithdrawCommand,
                        zStaffSimulatorPublishCommandOutput,
                        zStaffSimulatorWithdrawCommand,
                        zStaffScenarioPublishCommandOutput,
                        zStaffScenarioWithdrawCommand,
                    ])
                    .nullable()
            )
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'StaffDraftRecord', 'command'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        created_at: zStaffLessonTime,
        document: structuralInputSchema(
            propertySchema(schemas, 'StaffDraftRecord', 'document'),
            schemas
        )
            .pipe(
                z.discriminatedUnion('kind', [
                    zStaffLessonDraftOutput,
                    zStaffCourseDraft,
                    zStaffSimulatorDraft,
                    zStaffScenarioDraft,
                ])
            )
            .superRefine((value, context) =>
                refineConstraints(
                    missingConstraints(
                        propertySchema(schemas, 'StaffDraftRecord', 'document'),
                        value,
                        schemas,
                        []
                    ),
                    context
                )
            ),
        draft_id: createValidatorSchema1(),
        receipt: z
            .union([
                zStaffLessonPublicationReceipt,
                zStaffCourseReceipt,
                zStaffSimulatorReceipt,
                zStaffScenarioReceipt,
            ])
            .nullable(),
        state: z.enum(['editing', 'pending', 'resolved']),
        updated_at: zStaffLessonTime,
    })
    .strict();
