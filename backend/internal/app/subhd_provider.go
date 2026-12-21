package app

import (
	"context"

	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/subhd"
)

// subHDWechatProvider is SubHD's optional verification-gate surface.
// Other providers don't need to implement it.
type subHDWechatProvider interface {
	provider.Source
	BeginWechatVerification(ctx context.Context) (*subhd.WechatGateCode, error)
	CheckWechatVerification(ctx context.Context) (*subhd.WechatGateStatus, error)
}

// Compile-time check that the production SubHD client satisfies its capability.
var _ subHDWechatProvider = (*subhd.Client)(nil)
