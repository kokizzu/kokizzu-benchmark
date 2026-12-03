// TinyCC cannot parse the upstream header's attributed inline abort hook.
// The upstream header documents SAFE_MATH_FAIL_DEFINED for this override.
#include <stdlib.h>
#include <limits.h>

// TinyCC's preprocessor mishandles UINT_MAX right shifts by its int width.
#undef UINT_MAX
#define UINT_MAX 0xffffffffULL

#define SAFE_MATH_FAIL_DEFINED
static inline void safe_math_fail(const char *message) {
    (void)message;
    abort();
}

#include "BigInt.c"
