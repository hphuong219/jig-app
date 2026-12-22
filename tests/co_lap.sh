# co_lap.sh — nạp bằng `source`, không phải test: các biến giữ bản thử của app (build-app.sh --kiem) khỏi đồ thật của người đang dùng Jig.
# App đọc kiem-env.txt rồi đưa cho cầu con. Thiếu CAU_LOI_TEP là xoá trắng ~/Library/Logs/fa-devops-console.err thật; thiếu TMUX_TMPDIR là chung
# socket tmux fa-cau với Phiên SSH đang mở; các biến còn lại mặc định trỏ ~/.config/fa-cau, ~/.aws. Kịch bản đặt đè được: in dòng của nó SAU các dòng này.
#   co_lap_env <thư mục thử> >> kiem-env.txt
co_lap_env() {
  mkdir -p "$1/cl/tm" "$1/cl/hoi" "$1/cl/sso"
  printf '%s\n' "CAU_LOI_TEP=$1/cl/loi.err" "TMUX_TMPDIR=$1/cl/tm" "CAU_TO_CHUC_TEP=$1/cl/to-chuc.json" "CAU_CONG_CU_TEP=$1/cl/cong-cu.json" "CAU_SETUP_TEP=$1/cl/setup.json" \
    "CAU_API_TEP=$1/cl/api.json" "CAU_AWS_ENV_TEP=$1/cl/aws-env.json" "CAU_XUAT_TEP=$1/cl/xuat.json" "CAU_DEVOPS_RA=$1/cl/devops.json" "CAU_ARGO_TOKEN=$1/cl/argo.token" \
    "CAU_HOI_THU_MUC=$1/cl/hoi" "CAU_NGUON=$1/cl/nguon" "CAU_THAO_TAC=$1/cl/tt.jsonl" "CAU_AWS_SSO_CACHE=$1/cl/sso" "CAU_AWS_SSO_KHOA=$1/cl/sso-khoa" "AWS_CONFIG_FILE=$1/cl/aws-config"
}
