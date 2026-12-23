import z from "zod"

import { params } from "@owanturist/internals/params"
import type { Setter } from "@owanturist/internals/setter"

import {
  FormOptional,
  type FormOptionalErrorSetter,
  type FormOptionalOptions,
  FormShape,
  FormUnit,
  type Result,
  type ValidateStrategy,
} from "../../src"

describe("types", () => {
  const enabled = FormUnit(0, {
    validate: (input): Result<number, boolean> => (input > 0 ? [null, input % 2 === 0] : [0, null]),
  })
  const element = FormShape({
    _0: FormUnit(0, {
      schema: z.number(),
    }),
    _1: FormUnit<string, null, number>("0", {
      transform: (input) => input.length,
    }),
    _2: FormUnit(true),
  })

  const form = FormOptional(enabled, element)

  type ErrorSchema = null | {
    readonly enabled: null | number
    readonly element: null | {
      readonly _0: null | ReadonlyArray<string>
      readonly _1: null
      readonly _2: null
    }
  }

  interface ErrorVerboseSchema {
    readonly enabled: null | number
    readonly element: {
      readonly _0: null | ReadonlyArray<string>
      readonly _1: null
      readonly _2: null
    }
  }

  type ErrorOnSetter = Setter<
    null | {
      readonly enabled?: Setter<null | number>
      readonly element?: Setter<
        null | {
          readonly _0?: Setter<null | ReadonlyArray<string>>
          readonly _1?: Setter<null>
          readonly _2?: Setter<null>
        },
        [
          {
            readonly _0: null | ReadonlyArray<string>
            readonly _1: null
            readonly _2: null
          },
        ]
      >
    },
    [ErrorVerboseSchema]
  >

  it("matches schema type for getError(monitor, select?)", ({ monitor }) => {
    expectTypeOf(form.getError(monitor)).toEqualTypeOf<ErrorSchema>()

    expectTypeOf(form.getError(monitor, params._first)).toEqualTypeOf<ErrorSchema>()

    expectTypeOf(form.getError(monitor, params._second)).toEqualTypeOf<ErrorVerboseSchema>()
  })

  it("matches setter type for setError(setter)", () => {
    expectTypeOf(form.setError).toEqualTypeOf<(setter: ErrorOnSetter) => void>()
  })

  it("allows passing concise value to setError", ({ monitor }) => {
    const error0 = form.getError(monitor)
    const error0Concise = form.getError(monitor, params._first)
    const error0Verbose = form.getError(monitor, params._second)

    form.setError(error0Concise)

    expect(form.getError(monitor)).toStrictEqual(error0)
    expect(form.getError(monitor, params._first)).toStrictEqual(error0Concise)
    expect(form.getError(monitor, params._second)).toStrictEqual(error0Verbose)
  })

  it("allows passing verbose value to setError", ({ monitor }) => {
    const error0 = form.getError(monitor)
    const error0Concise = form.getError(monitor, params._first)
    const error0Verbose = form.getError(monitor, params._second)

    form.setError(error0Verbose)

    expect(form.getError(monitor)).toStrictEqual(error0)
    expect(form.getError(monitor, params._first)).toStrictEqual(error0Concise)
    expect(form.getError(monitor, params._second)).toStrictEqual(error0Verbose)
  })

  it("allows passing verbose value in setError callback", ({ monitor }) => {
    const error0 = form.getError(monitor)
    const error0Concise = form.getError(monitor, params._first)
    const error0Verbose = form.getError(monitor, params._second)

    form.setError((verbose) => verbose)

    expect(form.getError(monitor)).toStrictEqual(error0)
    expect(form.getError(monitor, params._first)).toStrictEqual(error0Concise)
    expect(form.getError(monitor, params._second)).toStrictEqual(error0Verbose)
  })

  it("ensures FormOptionalOptions.error type", () => {
    const form = FormOptional(enabled, element, {
      error: {
        // @ts-expect-error should be null | number
        enabled: "",
        element: {
          // @ts-expect-error should be null | ReadonlyArray<string>
          _0: "",
          // @ts-expect-error should be null
          _1: false,
        },
      },
    } satisfies FormOptionalOptions<typeof enabled, typeof element>)

    expectTypeOf(form).not.toBeUndefined()
  })

  describe("nested", () => {
    const parent = FormOptional(
      FormUnit("", {
        schema: z.string().transform((input) => !input),
      }),
      form,
    )

    type ParentErrorSchema = null | {
      readonly enabled: null | ReadonlyArray<string>
      readonly element: ErrorSchema
    }

    interface ParentErrorVerboseSchema {
      readonly enabled: null | ReadonlyArray<string>
      readonly element: ErrorVerboseSchema
    }

    type ParentErrorSetter = Setter<
      null | {
        readonly enabled?: Setter<null | ReadonlyArray<string>>
        readonly element?: ErrorOnSetter
      },
      [ParentErrorVerboseSchema]
    >

    it("matches schema type for getError(monitor, select?)", ({ monitor }) => {
      expectTypeOf(parent.getError(monitor)).toEqualTypeOf<ParentErrorSchema>()

      expectTypeOf(parent.getError(monitor, params._first)).toEqualTypeOf<ParentErrorSchema>()

      expectTypeOf(
        parent.getError(monitor, params._second),
      ).toEqualTypeOf<ParentErrorVerboseSchema>()
    })

    it("matches setter type for setError(setter)", () => {
      expectTypeOf(parent.setError).toEqualTypeOf<(setter: ParentErrorSetter) => void>()
    })

    it("allows passing concise value to setError", ({ monitor }) => {
      const concise = parent.getError(monitor, params._first)

      parent.setError(concise)

      expect(parent.getError(monitor, params._first)).toStrictEqual(concise)
    })

    it("allows passing verbose value to setError", ({ monitor }) => {
      const verbose = parent.getError(monitor, params._second)

      parent.setError(verbose)

      expect(parent.getError(monitor, params._second)).toStrictEqual(verbose)
    })
  })
})

describe.each(["onTouch" as const, "onChange" as const, "onSubmit" as const, "onInit" as const])(
  "when any validateOn (%s)",
  (validateOn) => {
    it("selects only the enables's error when it has an error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          schema: z.boolean(),
          error: ["custom"],
        }),
        FormUnit(0, {
          error: 123,
        }),
        {
          validateOn,
        },
      )

      const concise = {
        enabled: ["custom"],
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: ["custom"],
        element: 123,
      })
    })

    it("selects the custom error regardless of the validate strategy", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            schema: z.boolean(),
          }),
          FormUnit("0", {
            error: true,
          }),
        ),
        {
          validateOn,
        },
      )

      const error = {
        enabled: null,
        element: {
          enabled: null,
          element: true,
        },
      }

      expect(form.getError(monitor)).toStrictEqual(error)
      expect(form.getError(monitor, params._first)).toStrictEqual(error)
      expect(form.getError(monitor, params._second)).toStrictEqual(error)
    })
  },
)

describe.each(["onTouch" as const, "onChange" as const, "onSubmit" as const])(
  "when runtime validateOn (%s)",
  (validateOn) => {
    it("selects null for validating error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            schema: z.string(),
          }),
        ),
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: null,
          element: null,
        },
      })
    })
  },
)

describe("when after trigger", () => {
  function setup(validateOn: ValidateStrategy) {
    return FormOptional(
      FormUnit(true, {
        validateOn,
        schema: z.boolean(),
      }),
      FormOptional(
        FormUnit(true, {
          validateOn,
          schema: z.boolean(),
        }),
        FormUnit("0", {
          validateOn,
          schema: z.number(),
        }),
      ),
    )
  }

  describe.each<
    [strategy: ValidateStrategy, trigger?: (form: ReturnType<typeof setup>) => void | Promise<void>]
  >([
    ["onInit" as const],

    [
      "onChange" as const,
      (form) => {
        form.setInput({
          element: {
            element: "123",
          },
        })
      },
    ],

    [
      "onTouch" as const,
      (form) => {
        form.setTouched({
          element: {
            element: true,
          },
        })
      },
    ],

    [
      "onSubmit" as const,
      async (form) => {
        await form.submit()
      },
    ],
  ])("when validateOn=%s", (validateOn, trigger) => {
    describe("when enabled", () => {
      it("selects element's validating errors when units become dirty", async ({ monitor }) => {
        const form = setup(validateOn)

        await trigger?.(form)

        const error = {
          enabled: null,
          element: {
            enabled: null,
            element: [expect.any(String)],
          },
        }

        expect(form.getError(monitor)).toStrictEqual(error)
        expect(form.getError(monitor, params._first)).toStrictEqual(error)
        expect(form.getError(monitor, params._second)).toStrictEqual(error)
      })
    })
  })
})

describe("when defining top-level concise FormOptionalOptions.error", () => {
  const validateOn = "onInit" as const

  describe("when enabled", () => {
    it("overrides all errors", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: null,
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: null,
          element: null,
        },
      })
    })
  })

  describe("when disabled", () => {
    it("overrides only the enabled's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(false, {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: null,
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: ["custom_3"],
        },
      })
    })
  })

  describe("when enabled is invalid", () => {
    it("overrides only the enabled's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit("", {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: null,
        },
      )

      const concise = {
        enabled: [expect.stringContaining("Invalid input")],
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: [expect.stringContaining("Invalid input")],
        element: {
          enabled: ["custom_2"],
          element: ["custom_3"],
        },
      })
    })
  })
})

describe("when defining FormOptionalOptions.error.enabled", () => {
  const validateOn = "onInit" as const

  describe("when enabled", () => {
    it("overrides only the enabled's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            enabled: null,
          },
        },
      )

      const concise = {
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: null,
        },
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: ["custom_3"],
        },
      })
    })
  })

  describe("when disabled", () => {
    it("overrides only the enabled's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(false, {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            enabled: null,
          },
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: ["custom_3"],
        },
      })
    })
  })

  describe("when enabled is invalid", () => {
    it("overrides only the enabled's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit("", {
          validateOn,
          error: ["custom"],
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            enabled: null,
          },
        },
      )

      const concise = {
        enabled: [expect.stringContaining("Invalid input")],
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: [expect.stringContaining("Invalid input")],
        element: {
          enabled: ["custom_2"],
          element: ["custom_3"],
        },
      })
    })
  })
})

describe("when defining FormOptionalOptions.error.element", () => {
  const validateOn = "onInit" as const

  describe("when enabled", () => {
    it("overrides only the element's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: null,
          },
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: null,
          element: null,
        },
      })
    })

    it("overrides nested optional", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(true, {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: {
              element: null,
            },
          },
        },
      )

      const concise = {
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: null,
        },
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: null,
        },
      })
    })
  })

  describe("when disabled", () => {
    it("overrides only the element's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(false, {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: null,
          },
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: null,
          element: null,
        },
      })
    })

    it("overrides nested optional", ({ monitor }) => {
      const form = FormOptional(
        FormUnit(false, {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: {
              element: null,
            },
          },
        },
      )

      expect(form.getError(monitor)).toBeNull()
      expect(form.getError(monitor, params._first)).toBeNull()
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: null,
        element: {
          enabled: ["custom_2"],
          element: null,
        },
      })
    })
  })

  describe("when active is invalid", () => {
    it("overrides only the element's error", ({ monitor }) => {
      const form = FormOptional(
        FormUnit("", {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: null,
          },
        },
      )

      const concise = {
        enabled: [expect.stringContaining("Invalid input")],
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: [expect.stringContaining("Invalid input")],
        element: {
          enabled: null,
          element: null,
        },
      })
    })

    it("overrides nested optional", ({ monitor }) => {
      const form = FormOptional(
        FormUnit("", {
          validateOn,
          schema: z.boolean(),
        }),
        FormOptional(
          FormUnit(true, {
            validateOn,
            error: ["custom_2"],
            schema: z.boolean(),
          }),
          FormUnit("0", {
            validateOn,
            error: ["custom_3"],
            schema: z.string(),
          }),
        ),
        {
          error: {
            element: {
              element: null,
            },
          },
        },
      )

      const concise = {
        enabled: [expect.stringContaining("Invalid input")],
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: [expect.stringContaining("Invalid input")],
        element: {
          enabled: ["custom_2"],
          element: null,
        },
      })
    })
  })
})

// --------------

describe("stable error value", () => {
  const validateOn = "onInit" as const

  it("subsequently selects equal error", ({ monitor }) => {
    const form = FormOptional(
      FormUnit(true, {
        validateOn,
        schema: z.boolean(),
      }),
      FormOptional(
        FormUnit(true, {
          validateOn,
          schema: z.boolean(),
        }),
        FormUnit("0", {
          validateOn,
          error: ["custom_3"],
          schema: z.string(),
        }),
      ),
    )

    expect(form.getError(monitor)).toBeInstanceOf(Object)
    expect(form.getError(monitor)).toBe(form.getError(monitor))

    expect(form.getError(monitor, params._first)).toBeInstanceOf(Object)
    expect(form.getError(monitor, params._first)).toBe(form.getError(monitor, params._first))

    expect(form.getError(monitor, params._second)).toBeInstanceOf(Object)
    expect(form.getError(monitor, params._second)).toBe(form.getError(monitor, params._second))
  })
})

describe("using recursive setter", () => {
  const validateOn = "onInit" as const

  const enabled = FormUnit(0, {
    validateOn,
    validate: (input): Result<string, boolean> => {
      if (input < 0) {
        return ["Too small", null]
      }

      return [null, input % 2 === 0]
    },
  })

  const element = FormOptional(
    FormUnit(true, {
      validateOn,
      schema: z.boolean(),
    }),
    FormUnit("0", {
      error: true,
    }),
  )

  function setup(options?: FormOptionalOptions<typeof enabled, typeof element>) {
    return FormOptional(enabled, element, options)
  }

  describe.each<
    [
      string,
      (
        input: FormOptionalErrorSetter<typeof enabled, typeof element>,
      ) => FormOptional<typeof enabled, typeof element>,
    ]
  >([
    ["FormOptionalOptions.error", (error) => setup({ error })],

    [
      "FormOptional.setError",
      (setter) => {
        const form = setup()

        form.setError(setter)

        return form
      },
    ],
  ])("in %s", (_, setup) => {
    it("passes initial and input recursively to all setters", ({ monitor }) => {
      expect.assertions(8)

      const form = setup(($) => {
        expectTypeOf($).toEqualTypeOf<{
          readonly enabled: null | string
          readonly element: {
            readonly enabled: null | ReadonlyArray<string>
            readonly element: null | boolean
          }
        }>()

        expect($).toStrictEqual({
          enabled: null,
          element: {
            enabled: null,
            element: true,
          },
        })

        return {
          enabled: ($_enabled) => {
            expectTypeOf($_enabled).toEqualTypeOf<null | string>()
            expect($_enabled).toBeNull()

            return "Custom error"
          },

          element: ($_element) => {
            expectTypeOf($_element).toEqualTypeOf<{
              readonly enabled: null | ReadonlyArray<string>
              readonly element: null | boolean
            }>()

            expect($_element).toStrictEqual({
              enabled: null,
              element: true,
            })

            return {
              enabled: ($_elementEnabled) => {
                expectTypeOf($_elementEnabled).toEqualTypeOf<null | ReadonlyArray<string>>()
                expect($_elementEnabled).toBeNull()

                return ["custom", "error"]
              },

              element: ($_elementElement) => {
                expectTypeOf($_elementElement).toEqualTypeOf<null | boolean>()
                expect($_elementElement).toBe(true)

                return false
              },
            }
          },
        }
      })

      const concise = {
        enabled: "Custom error",
        element: null,
      }

      expect(form.getError(monitor)).toStrictEqual(concise)
      expect(form.getError(monitor, params._first)).toStrictEqual(concise)
      expect(form.getError(monitor, params._second)).toStrictEqual({
        enabled: "Custom error",
        element: {
          enabled: ["custom", "error"],
          element: false,
        },
      })
    })
  })
})
