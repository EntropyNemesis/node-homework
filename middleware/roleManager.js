const { StatusCodes } = require("http-status-codes");

const send403 = (res) => {
  res
    .status(StatusCodes.FORBIDDEN)
    .json({ message: "Sorry, this user is not authorized to access this page." });
};

module.exports = async (req, res, next) => {
    console.log(req.user);
  const role = req.user?.role;
  if (role !== "manager") {
    return send403(res);
  } 
  next();
}