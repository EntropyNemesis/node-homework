const prisma = require("../db/prisma");
const { StatusCodes } = require("http-status-codes");
//these imports, involving the built-in crypto module, enable us to hash the passwords
const crypto = require("crypto");
const util = require("util");
const scrypt = util.promisify(crypto.scrypt);
const { userSchema } = require("../validation/userSchema");

const { randomUUID } = require("crypto");
const jwt = require("jsonwebtoken");

const cookieFlags = (req) => {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // only when HTTPS is available
    sameSite: "Strict",
  };
};

const setJwtCookie = (req, res, user) => {
  // Signs the JWT
  const payload = { id: user.id, role: user.role, csrfToken: randomUUID() };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" }); // 1 hour expiration
  // Sets the cookie.  Note that the cookie flags have to be different in production and in test.
  res.cookie("jwt", token, { ...cookieFlags(req), maxAge: 3600000 }); // 1 hour expiration
  return payload.csrfToken; // this is needed in the body returned by logon() or register()
};

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64);
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function comparePassword(inputPassword, storedHash) {
  const [salt, key] = storedHash.split(":");
  const keyBuffer = Buffer.from(key, "hex");
  const derivedKey = await scrypt(inputPassword, salt, 64);
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

//inserts a user into the database
async function register(req, res, next) {
  if (!req.body) req.body = {};
  //adding ReCAPTCHA token
  let isPerson = false;
  if (req.body.recaptchaToken) {
    const token = req.body.recaptchaToken;
    const params = new URLSearchParams();
    params.append("secret", process.env.RECAPTCHA_SECRET);
    params.append("response", token);
    params.append("remoteip", req.ip);
    const response = await fetch(
      // might throw an error that would cause a 500 from the error handler
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        body: params.toString(),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );
    const data = await response.json();
    if (data.success) isPerson = true;
    delete req.body.recaptchaToken;
  } else if (
    process.env.RECAPTCHA_BYPASS &&
    req.get("X-Recaptcha-Test") === process.env.RECAPTCHA_BYPASS
  ) {
    // might be a test environment
    isPerson = true;
  }
  if (!isPerson) {
    return res
      .status(StatusCodes.BAD_REQUEST)
      .json({ message: "Bot verification failed. Please complete the reCAPTCHA." });
  }
  //checking req.body before creating user
  const { error, value } = userSchema.validate(req.body, { abortEarly: false });
  if (error)
    return res.status(400).json({
      message: "Validation failed",
      details: error.details,
    });

  // use value.email, value.name, and value.password after this point

  value.hashedPassword = await hashPassword(value.password);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { name: value.name, email: value.email, hashedPassword: value.hashedPassword },
        select: { name: true, email: true, id: true} // specify the column values to return
    });

   // Create 3 welcome tasks using createMany
    const welcomeTaskData = [
      { title: "Complete your profile", userId: newUser.id, priority: "medium" },
      { title: "Add your first task", userId: newUser.id, priority: "high" },
      { title: "Explore the app", userId: newUser.id, priority: "low" }
    ];
    await tx.task.createMany({ data: welcomeTaskData });

    // Fetch the created tasks to return them
    const welcomeTasks = await tx.task.findMany({
      where: {
        userId: newUser.id,
        title: { in: welcomeTaskData.map(t => t.title) }
      },
      select: {
        id: true,
        title: true,
        isCompleted: true,
        userId: true,
        priority: true
      }
    });

    return { user: newUser, welcomeTasks };
  });

  //mark the user as logged in by storing their database id
  const csrfToken = setJwtCookie(req, res, result.user);

  //sends the response as JSON
  res.status(201).json({
    csrfToken,
    user: {name: result.user.name, email: result.user.email },
    welcomeTasks: result.welcomeTasks,
    transactionStatus: "success" 
  });
  return;

  } catch (err) {
    // the email might already be registered
    if (err.code === "P2002") {
      // send the appropriate error back -- the email was already registered
      return res
        .status(400)
        .json({ message: "A user with that email already exists." });
    } else {
      return next(err); // the error handler takes care of other errors
    }
  }
}
  

async function logon(req, res) {
  let { email, password } = req.body;
  email = email.toLowerCase()
  const registeredUser = await prisma.user.findUnique({ 
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      hashedPassword: true
    }});

  const goodCredentials =
    registeredUser &&
    (await comparePassword(password, registeredUser.hashedPassword));

  if (!goodCredentials) {
    res
      .status(401)
      .json({ message: "Could not log on, due to invalid email or password." });
    return;
  }

  const csrfToken = setJwtCookie(req, res, registeredUser);
  res
    .status(200)
    .json({ 
      csrfToken, 
      name: registeredUser.name, 
      email: registeredUser.email 
    });
}

function logoff(req, res) {
  res.clearCookie("jwt", cookieFlags(req));
  res
    .status(200)
    .json({ message: "You have successfully logged out. See you soon!" });
}

module.exports = {
  register,
  logon,
  logoff,
};
