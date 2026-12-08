const { userSchema } = require("../validation/userSchema");
const { taskSchema, patchTaskSchema } = require("../validation/taskSchema");
const waitForRouteHandlerCompletion = require("../test/waitForRouteHandlerCompletion");

describe("user object validation tests", () => {
  it("1. doesn't permit a trivial password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "password" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "password"),
    ).toBeDefined();
  });

  it("2. user schema requires that an email be specified", () => {
    const { error } = userSchema.validate(
      { name: "Bob", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "email"),
    ).toBeDefined();
  });

  it("3. user schema does not accept an invalid email", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bobsamplecom", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "email" && detail.type == "string.email"),
    ).toBeDefined();
  });
  
  it("4. user schema requires a password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email:  "bob@sample.com" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "password"),
    ).toBeDefined();
  });

  it("5. user schema requires name", () => {
    const { error } = userSchema.validate(
      { email:  "bob@sample.com", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "name"),
    ).toBeDefined();
  });

  it("6. name must be valid (3 to 30 characters)", () => {
    const { error: minError } = userSchema.validate(
      { name: "St", email: "bob@sample.com", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    const { error: maxError } = userSchema.validate(
      { name: "JohnJacobJingleHeimerSchmitThatsMyNameToo", email: "bob@sample.com", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    expect(
      minError.details.some((detail) => 
        detail.context.key == "name" && 
        detail.type == "string.min") &&
      maxError.details.some((detail) => 
        detail.context.key == "name" && 
        detail.type == "string.max"),
    ).toBe(true);
  });

  it("7. if validation is performed on a valid user object, error comes back falsy", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "cAptA!ncrUnch42" },
      { abortEarly: false },
    );
    expect(error).toBeFalsy();
  });
});

//testing validation for tasks
describe("task object validation tests", () => {
  it("8. requires a title", () => {
    const { error } = taskSchema.validate(
      { isCompleted: "true", priority: "medium" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "title"),
    ).toBeDefined();
  });

  it("9. if an isCompleted value is specified, it must be valid", () => {
    const { error } = taskSchema.validate(
      { title: "send a special package", isCompleted: "random", priority: "medium" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "isCompleted"),
    ).toBeDefined();
  });

  it("10. If an isCompleted value is not specified but the rest of the object is valid, a default of false is provided by validation", () => {
    const { value } = taskSchema.validate(
      { title: "send a special package", priority: "medium" },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBe(false);
  });

  it("11. If isCompleted in the provided object has the value true, it remains true after validation", () => {
    const { value } = taskSchema.validate(
      { title: "send a special package", isCompleted: true, priority: "medium" },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBe(true);
  });
});

describe("patch task object validation tests", () => {
  it("12. doesn't require a title", () => {
    const { error } = patchTaskSchema.validate(
      { isCompleted: true, priority: "medium" },
      { abortEarly: false },
    );
    expect(error).toBeFalsy();
  });

  it("13. If no value is provided for isCompleted this remains undefined in the returned value", () => {
    const { value } = patchTaskSchema.validate(
      { title: "send a special package", priority: "medium" },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBeUndefined();
  });
});