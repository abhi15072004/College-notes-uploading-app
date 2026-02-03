// Grant access to specific roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user.role}' is not authorized to access this route`,
      });
    }
    next();
  };
};

// Check if user is the owner of the resource
exports.checkOwnership = (model) => {
  return async (req, res, next) => {
    try {
      const resource = await model.findById(req.params.id);

      if (!resource) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found',
        });
      }

      // Check ownership
      if (resource.uploadedBy.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to modify this resource',
        });
      }

      req.resource = resource;
      next();
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: 'Server error',
      });
    }
  };
};
